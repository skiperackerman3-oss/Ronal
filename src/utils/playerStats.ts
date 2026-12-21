import { Player, ClubProfile, MatchState } from '../types';
import { registry } from './finance';
import { getActiveGameSeed, getItemForCurrentSave, setItemForCurrentSave, setItemForSave, removeItemForCurrentSave, registerBeforeSeedChangeHook, registerBeforeWipeHook } from './saveManager';
import { registerBeforeFlushHook } from '../platform/storageFactory';

export type CompetitionType = 'LIGA' | 'COPA_NACIONAL' | 'INTERNACIONAL';

export const STATS_KEYS: Record<CompetitionType, string> = {
  LIGA: 'stats_LIGA',
  COPA_NACIONAL: 'stats_COPA_NACIONAL',
  INTERNACIONAL: 'stats_INTERNACIONAL',
};

export interface CompetitionStats {
  matchesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  ratingAvgSum: number;
  isSuspended?: boolean;
  suspensionReason?: string;
  suspensionMatchesRemaining?: number;
}

export interface PlayerStatsRecord {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  clubFlag: string;
  leagueId: string;
  position: 'POR' | 'DEF' | 'MED' | 'DEL';
  rating: number;

  competitions: {
    LIGA: CompetitionStats;
    COPA_NACIONAL: CompetitionStats;
    INTERNACIONAL: CompetitionStats;
  };

  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  matchesPlayed: number;
  ratingAvgSum: number;
  isSuspended?: boolean;
  suspensionReason?: string;
  suspensionRoundsRemaining?: number;
  isInjured?: boolean;
  injuryName?: string;
  injuryWeeksRemaining?: number;
}

export interface LeagueStatsMap {
  [playerId: string]: PlayerStatsRecord;
}

export interface CompetitionStatsBucket {
  processedMatchIds: string[];
  statsMap: LeagueStatsMap;
}

const LEGACY_STORAGE_KEY = 'player_league_stats';

interface CachedStatsBucket {
  seed: string;
  raw: string | null;
  bucket: CompetitionStatsBucket;
  dirty: boolean;
}

const statsBucketCache: Partial<Record<CompetitionType, CachedStatsBucket>> = {};
let statsBatchDepth = 0;

export function clearPlayerStatsMemoryCache(): void {
  delete statsBucketCache.LIGA;
  delete statsBucketCache.COPA_NACIONAL;
  delete statsBucketCache.INTERNACIONAL;
  statsBatchDepth = 0;
}

export function clearPendingPlayerStatsForSeed(seed: string): void {
  const normalizedSeed = (seed || '').trim();
  if (!normalizedSeed) return;
  (Object.keys(STATS_KEYS) as CompetitionType[]).forEach(compType => {
    const entry = statsBucketCache[compType];
    if (entry && entry.seed === normalizedSeed) {
      delete statsBucketCache[compType];
    }
  });
}

export function beginPlayerStatsBatch(): void {
  statsBatchDepth += 1;
}

export function flushPlayerStatsBatch(): void {
  const activeSeed = getActiveGameSeed();
  (Object.keys(STATS_KEYS) as CompetitionType[]).forEach(compType => {
    const entry = statsBucketCache[compType];
    if (!entry || !entry.dirty) return;
    if (entry.seed !== activeSeed) {
      try {
        if (entry.bucket.processedMatchIds.length > 300) {
          entry.bucket.processedMatchIds = entry.bucket.processedMatchIds.slice(-300);
        }
        const serialized = JSON.stringify(entry.bucket);
        setItemForSave(entry.seed, STATS_KEYS[compType], serialized);
        entry.raw = serialized;
        entry.dirty = false;
      } catch (err) {
        console.error(`Error flushing stats bucket ${compType} for seed ${entry.seed}:`, err);
      }
      return;
    }
    try {
      if (entry.bucket.processedMatchIds.length > 300) {
        entry.bucket.processedMatchIds = entry.bucket.processedMatchIds.slice(-300);
      }
      const serialized = JSON.stringify(entry.bucket);
      setItemForCurrentSave(STATS_KEYS[compType], serialized);
      entry.raw = serialized;
      entry.dirty = false;
    } catch (err) {
      console.error(`Error flushing stats bucket ${compType}:`, err);
    }
  });
}

export function endPlayerStatsBatch(): void {
  if (statsBatchDepth > 0) {
    statsBatchDepth -= 1;
  }
  if (statsBatchDepth === 0) {
    flushPlayerStatsBatch();
  }
}

registerBeforeFlushHook(flushPlayerStatsBatch);
registerBeforeSeedChangeHook(() => {
  flushPlayerStatsBatch();
});
registerBeforeWipeHook((seed) => {
  if (!seed) {
    clearPlayerStatsMemoryCache();
    return;
  }
  clearPendingPlayerStatsForSeed(seed);
});

export function createEmptyCompetitionStats(): CompetitionStats {
  return {
    matchesPlayed: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    ratingAvgSum: 0,
    isSuspended: false,
    suspensionReason: undefined,
    suspensionMatchesRemaining: 0,
  };
}

export function createEmptyCompetitions() {
  return {
    LIGA: createEmptyCompetitionStats(),
    COPA_NACIONAL: createEmptyCompetitionStats(),
    INTERNACIONAL: createEmptyCompetitionStats(),
  };
}

/**
 * Migrate legacy player_league_stats data into the 3 new canonical buckets.
 * Executes once and removes player_league_stats forever.
 */
/**
 * Migrates a single legacy flat player stats record into the structured 3-competition format.
 * Idempotent: calling it on an already-migrated record preserves existing competition buckets.
 */
export function migrateRecord(rec: any): PlayerStatsRecord {
  const existingComps = rec?.competitions;
  const competitions = existingComps
    ? {
        LIGA: { ...createEmptyCompetitionStats(), ...(existingComps.LIGA || {}) },
        COPA_NACIONAL: { ...createEmptyCompetitionStats(), ...(existingComps.COPA_NACIONAL || {}) },
        INTERNACIONAL: { ...createEmptyCompetitionStats(), ...(existingComps.INTERNACIONAL || {}) },
      }
    : {
        LIGA: {
          matchesPlayed: rec?.matchesPlayed || 0,
          goals: rec?.goals || 0,
          assists: rec?.assists || 0,
          yellowCards: rec?.yellowCards || 0,
          redCards: rec?.redCards || 0,
          ratingAvgSum: rec?.ratingAvgSum || 0,
          isSuspended: !!rec?.isSuspended,
          suspensionReason: rec?.suspensionReason,
          suspensionMatchesRemaining: rec?.suspensionRoundsRemaining || 0,
        },
        COPA_NACIONAL: createEmptyCompetitionStats(),
        INTERNACIONAL: createEmptyCompetitionStats(),
      };

  const goals = competitions.LIGA.goals + competitions.COPA_NACIONAL.goals + competitions.INTERNACIONAL.goals;
  const assists = competitions.LIGA.assists + competitions.COPA_NACIONAL.assists + competitions.INTERNACIONAL.assists;
  const yellowCards = competitions.LIGA.yellowCards + competitions.COPA_NACIONAL.yellowCards + competitions.INTERNACIONAL.yellowCards;
  const redCards = competitions.LIGA.redCards + competitions.COPA_NACIONAL.redCards + competitions.INTERNACIONAL.redCards;
  const matchesPlayed = competitions.LIGA.matchesPlayed + competitions.COPA_NACIONAL.matchesPlayed + competitions.INTERNACIONAL.matchesPlayed;
  const ratingAvgSum = competitions.LIGA.ratingAvgSum + competitions.COPA_NACIONAL.ratingAvgSum + competitions.INTERNACIONAL.ratingAvgSum;

  return {
    playerId: rec?.playerId || '',
    playerName: rec?.playerName || 'Jugador',
    clubId: rec?.clubId || '',
    clubName: rec?.clubName || '',
    clubFlag: rec?.clubFlag || '',
    leagueId: rec?.leagueId || '',
    position: rec?.position || 'MED',
    rating: rec?.rating || 65,
    competitions,
    goals,
    assists,
    yellowCards,
    redCards,
    matchesPlayed,
    ratingAvgSum,
    isSuspended: !!(competitions.LIGA.isSuspended || competitions.COPA_NACIONAL.isSuspended || competitions.INTERNACIONAL.isSuspended),
    suspensionReason: competitions.LIGA.suspensionReason || competitions.COPA_NACIONAL.suspensionReason || competitions.INTERNACIONAL.suspensionReason,
    suspensionRoundsRemaining: Math.max(
      competitions.LIGA.suspensionMatchesRemaining || 0,
      competitions.COPA_NACIONAL.suspensionMatchesRemaining || 0,
      competitions.INTERNACIONAL.suspensionMatchesRemaining || 0
    ),
    isInjured: !!rec?.isInjured,
    injuryName: rec?.injuryName,
    injuryWeeksRemaining: rec?.injuryWeeksRemaining || 0,
  };
}

/**
 * Convenience helper to persist a LeagueStatsMap into a specific competition bucket (defaults to LIGA).
 */
export function saveStoredPlayerStats(
  statsMap: LeagueStatsMap,
  compType: CompetitionType = 'LIGA'
): void {
  const existing = getCompetitionStatsBucket(compType);
  saveCompetitionStatsBucket(compType, {
    processedMatchIds: existing.processedMatchIds,
    statsMap,
  });
}

export function migrateLegacyPlayerStatsIfNeeded(): void {
  try {
    const rawLegacy = getItemForCurrentSave(LEGACY_STORAGE_KEY);
    if (!rawLegacy) return;

    const legacyData: Record<string, any> = JSON.parse(rawLegacy);
    const legacyProcessedIdsRaw = getItemForCurrentSave('processed_suspension_match_ids');
    const legacyProcessedIds: string[] = legacyProcessedIdsRaw ? JSON.parse(legacyProcessedIdsRaw) : [];

    const bucketLIGA: CompetitionStatsBucket = { processedMatchIds: [...legacyProcessedIds], statsMap: {} };
    const bucketCOPA: CompetitionStatsBucket = { processedMatchIds: [...legacyProcessedIds], statsMap: {} };
    const bucketINT: CompetitionStatsBucket = { processedMatchIds: [...legacyProcessedIds], statsMap: {} };

    Object.keys(legacyData).forEach(pId => {
      const rec = legacyData[pId];
      if (!rec) return;

      const baseInfo = {
        playerId: rec.playerId || pId,
        playerName: rec.playerName || 'Jugador',
        clubId: rec.clubId || '',
        clubName: rec.clubName || '',
        clubFlag: rec.clubFlag || '',
        leagueId: rec.leagueId || '',
        position: rec.position || 'MED',
        rating: rec.rating || 65,
        isInjured: !!rec.isInjured,
        injuryName: rec.injuryName,
        injuryWeeksRemaining: rec.injuryWeeksRemaining || 0,
      };

      // 1. LIGA
      const compL = rec.competitions?.LIGA || {
        matchesPlayed: rec.matchesPlayed || 0,
        goals: rec.goals || 0,
        assists: rec.assists || 0,
        yellowCards: rec.yellowCards || 0,
        redCards: rec.redCards || 0,
        ratingAvgSum: rec.ratingAvgSum || 0,
        isSuspended: rec.isSuspended || false,
        suspensionReason: rec.suspensionReason,
        suspensionMatchesRemaining: rec.suspensionRoundsRemaining || 0,
      };

      bucketLIGA.statsMap[pId] = {
        ...baseInfo,
        competitions: createEmptyCompetitions(),
        goals: compL.goals || 0,
        assists: compL.assists || 0,
        yellowCards: compL.yellowCards || 0,
        redCards: compL.redCards || 0,
        matchesPlayed: compL.matchesPlayed || 0,
        ratingAvgSum: compL.ratingAvgSum || 0,
        isSuspended: !!compL.isSuspended,
        suspensionReason: compL.suspensionReason,
        suspensionRoundsRemaining: compL.suspensionMatchesRemaining || 0,
      };
      bucketLIGA.statsMap[pId].competitions.LIGA = { ...compL };

      // 2. COPA NACIONAL
      if (rec.competitions?.COPA_NACIONAL) {
        const compC = rec.competitions.COPA_NACIONAL;
        bucketCOPA.statsMap[pId] = {
          ...baseInfo,
          competitions: createEmptyCompetitions(),
          goals: compC.goals || 0,
          assists: compC.assists || 0,
          yellowCards: compC.yellowCards || 0,
          redCards: compC.redCards || 0,
          matchesPlayed: compC.matchesPlayed || 0,
          ratingAvgSum: compC.ratingAvgSum || 0,
          isSuspended: !!compC.isSuspended,
          suspensionReason: compC.suspensionReason,
          suspensionRoundsRemaining: compC.suspensionMatchesRemaining || 0,
        };
        bucketCOPA.statsMap[pId].competitions.COPA_NACIONAL = { ...compC };
      }

      // 3. INTERNACIONAL
      if (rec.competitions?.INTERNACIONAL) {
        const compI = rec.competitions.INTERNACIONAL;
        bucketINT.statsMap[pId] = {
          ...baseInfo,
          competitions: createEmptyCompetitions(),
          goals: compI.goals || 0,
          assists: compI.assists || 0,
          yellowCards: compI.yellowCards || 0,
          redCards: compI.redCards || 0,
          matchesPlayed: compI.matchesPlayed || 0,
          ratingAvgSum: compI.ratingAvgSum || 0,
          isSuspended: !!compI.isSuspended,
          suspensionReason: compI.suspensionReason,
          suspensionRoundsRemaining: compI.suspensionMatchesRemaining || 0,
        };
        bucketINT.statsMap[pId].competitions.INTERNACIONAL = { ...compI };
      }
    });

    saveCompetitionStatsBucket('LIGA', bucketLIGA);
    saveCompetitionStatsBucket('COPA_NACIONAL', bucketCOPA);
    saveCompetitionStatsBucket('INTERNACIONAL', bucketINT);

    removeItemForCurrentSave(LEGACY_STORAGE_KEY);
    removeItemForCurrentSave('processed_suspension_match_ids');
  } catch (err) {
    console.error('Error migrating legacy player stats:', err);
  }
}

/**
 * Reads a single bucket (LIGA, COPA_NACIONAL, or INTERNACIONAL) from save storage.
 */
export function getCompetitionStatsBucket(compType: CompetitionType): CompetitionStatsBucket {
  migrateLegacyPlayerStatsIfNeeded();
  const activeSeed = getActiveGameSeed();
  const cached = statsBucketCache[compType];
  if (cached && cached.seed === activeSeed) {
    if (cached.dirty) {
      return cached.bucket;
    }
    const rawNow = getItemForCurrentSave(STATS_KEYS[compType]);
    if (rawNow === cached.raw) {
      return cached.bucket;
    }
  }

  let raw: string | null = null;
  try {
    raw = getItemForCurrentSave(STATS_KEYS[compType]);
    if (raw) {
      const parsed: CompetitionStatsBucket = JSON.parse(raw);
      if (!parsed.processedMatchIds) parsed.processedMatchIds = [];
      if (!parsed.statsMap) parsed.statsMap = {};
      statsBucketCache[compType] = {
        seed: activeSeed,
        raw,
        bucket: parsed,
        dirty: false,
      };
      return parsed;
    }
  } catch {}

  const emptyBucket: CompetitionStatsBucket = { processedMatchIds: [], statsMap: {} };
  statsBucketCache[compType] = {
    seed: activeSeed,
    raw: null,
    bucket: emptyBucket,
    dirty: false,
  };
  return emptyBucket;
}

/**
 * Saves a single bucket to save storage.
 * When a stats batch is active, defers JSON serialization and storage write until flushPlayerStatsBatch().
 */
export function saveCompetitionStatsBucket(compType: CompetitionType, bucket: CompetitionStatsBucket): void {
  try {
    // Keep last 300 match IDs
    if (bucket.processedMatchIds.length > 300) {
      bucket.processedMatchIds = bucket.processedMatchIds.slice(-300);
    }
    const activeSeed = getActiveGameSeed();
    if (statsBatchDepth > 0) {
      const prev = statsBucketCache[compType];
      statsBucketCache[compType] = {
        seed: activeSeed,
        raw: prev && prev.seed === activeSeed ? prev.raw : null,
        bucket,
        dirty: true,
      };
      return;
    }
    const serialized = JSON.stringify(bucket);
    setItemForCurrentSave(STATS_KEYS[compType], serialized);
    statsBucketCache[compType] = {
      seed: activeSeed,
      raw: serialized,
      bucket,
      dirty: false,
    };
  } catch (err) {
    console.error(`Error saving stats bucket ${compType}:`, err);
  }
}

/**
 * Returns player stats for a specific competition.
 */
export function getStoredPlayerStats(compType: CompetitionType = 'LIGA'): LeagueStatsMap {
  const bucket = getCompetitionStatsBucket(compType);
  return bucket.statsMap;
}

/**
 * Returns player stats combined across all 3 competition buckets.
 * Useful for player profile cards displaying overall totals and breakdown.
 */
export function getCombinedPlayerStats(): LeagueStatsMap {
  const bucketLIGA = getCompetitionStatsBucket('LIGA').statsMap;
  const bucketCOPA = getCompetitionStatsBucket('COPA_NACIONAL').statsMap;
  const bucketINT = getCompetitionStatsBucket('INTERNACIONAL').statsMap;

  const combined: LeagueStatsMap = {};
  const allPlayerIds = new Set([
    ...Object.keys(bucketLIGA),
    ...Object.keys(bucketCOPA),
    ...Object.keys(bucketINT),
  ]);

  allPlayerIds.forEach(pId => {
    const pL = bucketLIGA[pId];
    const pC = bucketCOPA[pId];
    const pI = bucketINT[pId];

    const base = pL || pC || pI;
    if (!base) return;

    const compL = pL ? pL.competitions?.LIGA || pL : createEmptyCompetitionStats();
    const compC = pC ? pC.competitions?.COPA_NACIONAL || pC : createEmptyCompetitionStats();
    const compI = pI ? pI.competitions?.INTERNACIONAL || pI : createEmptyCompetitionStats();

    const isSuspended = !!(
      (pL && pL.isSuspended) ||
      (pC && pC.isSuspended) ||
      (pI && pI.isSuspended)
    );

    const isInjured = !!(
      (pL && pL.isInjured) ||
      (pC && pC.isInjured) ||
      (pI && pI.isInjured)
    );

    combined[pId] = {
      playerId: base.playerId,
      playerName: base.playerName,
      clubId: base.clubId,
      clubName: base.clubName,
      clubFlag: base.clubFlag,
      leagueId: base.leagueId,
      position: base.position,
      rating: base.rating,

      competitions: {
        LIGA: {
          matchesPlayed: compL.matchesPlayed || 0,
          goals: compL.goals || 0,
          assists: compL.assists || 0,
          yellowCards: compL.yellowCards || 0,
          redCards: compL.redCards || 0,
          ratingAvgSum: compL.ratingAvgSum || 0,
          isSuspended: !!pL?.isSuspended,
          suspensionReason: pL?.suspensionReason,
          suspensionMatchesRemaining: pL?.suspensionRoundsRemaining || 0,
        },
        COPA_NACIONAL: {
          matchesPlayed: compC.matchesPlayed || 0,
          goals: compC.goals || 0,
          assists: compC.assists || 0,
          yellowCards: compC.yellowCards || 0,
          redCards: compC.redCards || 0,
          ratingAvgSum: compC.ratingAvgSum || 0,
          isSuspended: !!pC?.isSuspended,
          suspensionReason: pC?.suspensionReason,
          suspensionMatchesRemaining: pC?.suspensionRoundsRemaining || 0,
        },
        INTERNACIONAL: {
          matchesPlayed: compI.matchesPlayed || 0,
          goals: compI.goals || 0,
          assists: compI.assists || 0,
          yellowCards: compI.yellowCards || 0,
          redCards: compI.redCards || 0,
          ratingAvgSum: compI.ratingAvgSum || 0,
          isSuspended: !!pI?.isSuspended,
          suspensionReason: pI?.suspensionReason,
          suspensionMatchesRemaining: pI?.suspensionRoundsRemaining || 0,
        },
      },

      goals: (compL.goals || 0) + (compC.goals || 0) + (compI.goals || 0),
      assists: (compL.assists || 0) + (compC.assists || 0) + (compI.assists || 0),
      yellowCards: (compL.yellowCards || 0) + (compC.yellowCards || 0) + (compI.yellowCards || 0),
      redCards: (compL.redCards || 0) + (compC.redCards || 0) + (compI.redCards || 0),
      matchesPlayed: (compL.matchesPlayed || 0) + (compC.matchesPlayed || 0) + (compI.matchesPlayed || 0),
      ratingAvgSum: (compL.ratingAvgSum || 0) + (compC.ratingAvgSum || 0) + (compI.ratingAvgSum || 0),

      isSuspended,
      suspensionReason: (pL?.isSuspended ? pL.suspensionReason : pC?.isSuspended ? pC.suspensionReason : pI?.suspensionReason),
      suspensionRoundsRemaining: Math.max(pL?.suspensionRoundsRemaining || 0, pC?.suspensionRoundsRemaining || 0, pI?.suspensionRoundsRemaining || 0),

      isInjured,
      injuryName: base.injuryName,
      injuryWeeksRemaining: base.injuryWeeksRemaining || 0,
    };
  });

  return combined;
}

/**
 * Checks if a player is suspended strictly in the specified competition.
 */
export function isPlayerSuspendedForCompetition(
  playerId: string,
  compType: CompetitionType,
  statsMap?: LeagueStatsMap
): boolean {
  const map = statsMap || getStoredPlayerStats(compType);
  const rec = map[playerId] || Object.values(map).find(r => r.playerId === playerId && r.isSuspended);
  if (!rec) return false;
  return !!(rec.isSuspended && (rec.suspensionRoundsRemaining || 0) > 0);
}

/**
 * Canonical entry point to record match statistics.
 * GUARANTEED IDEMPOTENT: If matchState.match.id is already in processedMatchIds
 * for the target competition, it exits instantly without modifying statistics.
 */
export function recordMatchStats(
  matchState: MatchState,
  allClubs: ClubProfile[]
): LeagueStatsMap {
  const rawCompType = matchState.match.competitionType;
  const compType: CompetitionType =
    rawCompType === 'COPA_NACIONAL' || rawCompType === 'INTERNACIONAL' ? rawCompType : 'LIGA';

  const bucket = getCompetitionStatsBucket(compType);
  const matchId = matchState.match.id;

  // STRICT IDEMPOTENCY GUARD
  if (bucket.processedMatchIds.includes(matchId)) {
    return bucket.statsMap;
  }

  bucket.processedMatchIds.push(matchId);
  const statsMap = bucket.statsMap;
  const newlySuspendedPlayerIds = new Set<string>();

  const processTeam = (
    lineup: MatchState['homeLineup'],
    bench: MatchState['homeBench'] | undefined,
    club: ClubProfile | undefined
  ) => {
    if (!club) return;
    const teamPlayers = [...(lineup || []), ...(bench || [])];

    teamPlayers.forEach(pState => {
      if (!pState || !pState.player) return;
      const p = pState.player;
      const pKey = `${p.id}_${club.id}`;

      if (!statsMap[pKey]) {
        // Fallback for legacy single-key records if matching player and club
        if (statsMap[p.id] && statsMap[p.id].clubId === club.id) {
          statsMap[pKey] = statsMap[p.id];
          delete statsMap[p.id];
        } else {
          statsMap[pKey] = {
            playerId: p.id,
            playerName: p.name,
            clubId: club.id,
            clubName: club.name,
            clubFlag: club.countryFlag,
            leagueId: club.leagueId,
            position: p.position,
            rating: p.rating,
            competitions: createEmptyCompetitions(),
            goals: 0,
            assists: 0,
            yellowCards: 0,
            redCards: 0,
            matchesPlayed: 0,
            ratingAvgSum: 0,
            isSuspended: false,
            suspensionRoundsRemaining: 0,
            isInjured: false,
            injuryWeeksRemaining: 0,
          };
        }
      }

      const rec = statsMap[pKey];
      const compStats = rec.competitions[compType] || createEmptyCompetitionStats();

      // Update played matches & rating
      if (!pState.isSubbedOut || pState.goals > 0 || pState.yellowCard) {
        rec.matchesPlayed += 1;
        rec.ratingAvgSum += pState.ratingMatch;
        compStats.matchesPlayed += 1;
        compStats.ratingAvgSum += pState.ratingMatch;
      }

      // Add goals & assists
      rec.goals += pState.goals;
      rec.assists += pState.assists;
      compStats.goals += pState.goals;
      compStats.assists += pState.assists;

      // Cards & Suspensions
      if (pState.yellowCard) {
        rec.yellowCards += 1;
        compStats.yellowCards += 1;

        if (rec.yellowCards % 3 === 0) {
          rec.isSuspended = true;
          rec.suspensionReason = `Acumulación de 3 tarjetas amarillas en ${compType}`;
          rec.suspensionRoundsRemaining = 1;
          compStats.isSuspended = true;
          compStats.suspensionReason = rec.suspensionReason;
          compStats.suspensionMatchesRemaining = 1;
          newlySuspendedPlayerIds.add(p.id);
        }
      }

      if (pState.redCard) {
        rec.redCards += 1;
        compStats.redCards += 1;
        rec.isSuspended = true;
        rec.suspensionReason = `Tarjeta roja en ${compType}`;
        rec.suspensionRoundsRemaining = 2;
        compStats.isSuspended = true;
        compStats.suspensionReason = rec.suspensionReason;
        compStats.suspensionMatchesRemaining = 2;
        newlySuspendedPlayerIds.add(p.id);
      }

      if (pState.injured) {
        rec.isInjured = true;
        rec.injuryName = 'Lesión muscular en partido';
        rec.injuryWeeksRemaining = Math.floor(Math.random() * 3) + 1;
      }

      rec.competitions[compType] = compStats;
    });
  };

  processTeam(matchState.homeLineup, matchState.homeBench, matchState.match.homeTeam);
  processTeam(matchState.awayLineup, matchState.awayBench, matchState.match.awayTeam);

  // Decrement suspensions in this competition for non-newly suspended players
  const decrementTeamSuspensions = (club: ClubProfile | undefined) => {
    if (!club) return;
    const roster = registry.getCompleteRoster ? registry.getCompleteRoster(club) : (club.players || []);
    roster.forEach(player => {
      const pKey = `${player.id}_${club.id}`;
      const rec = statsMap[pKey] || statsMap[player.id];
      if (!rec) return;

      if (rec.isSuspended && (rec.suspensionRoundsRemaining || 0) > 0) {
        if (!newlySuspendedPlayerIds.has(player.id)) {
          rec.suspensionRoundsRemaining = (rec.suspensionRoundsRemaining || 1) - 1;
          if (rec.suspensionRoundsRemaining <= 0) {
            rec.isSuspended = false;
            rec.suspensionReason = undefined;
            rec.suspensionRoundsRemaining = 0;
          }
        }
      }

      if (rec.isInjured && (rec.injuryWeeksRemaining || 0) > 0) {
        rec.injuryWeeksRemaining = (rec.injuryWeeksRemaining || 1) - 1;
        if (rec.injuryWeeksRemaining <= 0) {
          rec.isInjured = false;
          rec.injuryName = undefined;
          rec.injuryWeeksRemaining = 0;
        }
      }
    });
  };

  decrementTeamSuspensions(matchState.match.homeTeam);
  decrementTeamSuspensions(matchState.match.awayTeam);

  saveCompetitionStatsBucket(compType, bucket);
  return statsMap;
}

/**
 * Returns top scorers for a competition.
 */
export function getTopScorers(
  compType: CompetitionType = 'LIGA',
  leagueOrClubFilter?: string | string[],
  limit: number = 10
): PlayerStatsRecord[] {
  const statsMap = getStoredPlayerStats(compType);
  let list = Object.values(statsMap);

  if (leagueOrClubFilter) {
    if (Array.isArray(leagueOrClubFilter)) {
      list = list.filter(p => leagueOrClubFilter.includes(p.clubId) || leagueOrClubFilter.includes(p.leagueId));
    } else {
      list = list.filter(p => p.leagueId === leagueOrClubFilter || p.clubId === leagueOrClubFilter);
    }
  }

  return list
    .filter(p => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || b.rating - a.rating)
    .slice(0, limit);
}

/**
 * Returns top assists for a competition.
 */
export function getTopAssists(
  compType: CompetitionType = 'LIGA',
  leagueOrClubFilter?: string | string[],
  limit: number = 10
): PlayerStatsRecord[] {
  const statsMap = getStoredPlayerStats(compType);
  let list = Object.values(statsMap);

  if (leagueOrClubFilter) {
    if (Array.isArray(leagueOrClubFilter)) {
      list = list.filter(p => leagueOrClubFilter.includes(p.clubId) || leagueOrClubFilter.includes(p.leagueId));
    } else {
      list = list.filter(p => p.leagueId === leagueOrClubFilter || p.clubId === leagueOrClubFilter);
    }
  }

  return list
    .filter(p => p.assists > 0)
    .sort((a, b) => b.assists - a.assists || b.rating - a.rating)
    .slice(0, limit);
}

/**
 * Ensures seeded roster entries exist for all clubs in a league in stats_LIGA.
 */
export function ensureSeededLeaguePlayerStats(leagueId: string, leagueClubs: ClubProfile[]): PlayerStatsRecord[] {
  const bucket = getCompetitionStatsBucket('LIGA');
  const statsMap = bucket.statsMap;
  const result: PlayerStatsRecord[] = [];

  leagueClubs.forEach(club => {
    if (!club) return;
    const roster = registry.getCompleteRoster ? registry.getCompleteRoster(club) : (club.players || []);
    if (!roster) return;

    roster.forEach(p => {
      if (!p || !p.id) return;
      const pKey = `${p.id}_${club.id}`;
      if (!statsMap[pKey]) {
        if (statsMap[p.id] && statsMap[p.id].clubId === club.id) {
          statsMap[pKey] = statsMap[p.id];
          delete statsMap[p.id];
        } else {
          statsMap[pKey] = {
            playerId: p.id,
            playerName: p.name,
            clubId: club.id,
            clubName: club.name,
            clubFlag: club.countryFlag,
            leagueId,
            position: p.position,
            rating: p.rating,
            competitions: createEmptyCompetitions(),
            goals: 0,
            assists: 0,
            yellowCards: 0,
            redCards: 0,
            matchesPlayed: 0,
            ratingAvgSum: 0,
            isSuspended: false,
            isInjured: false,
          };
        }
      }
      result.push(statsMap[pKey]);
    });
  });

  saveCompetitionStatsBucket('LIGA', bucket);
  return result;
}

/**
 * Resets stored player stats for all 3 buckets.
 */
export function resetStoredPlayerStats(): void {
  clearPlayerStatsMemoryCache();
  saveCompetitionStatsBucket('LIGA', { processedMatchIds: [], statsMap: {} });
  saveCompetitionStatsBucket('COPA_NACIONAL', { processedMatchIds: [], statsMap: {} });
  saveCompetitionStatsBucket('INTERNACIONAL', { processedMatchIds: [], statsMap: {} });
  removeItemForCurrentSave(LEGACY_STORAGE_KEY);
  removeItemForCurrentSave('processed_suspension_match_ids');
}

