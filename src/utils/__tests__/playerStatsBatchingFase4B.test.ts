import {
  beginPlayerStatsBatch,
  endPlayerStatsBatch,
  flushPlayerStatsBatch,
  clearPlayerStatsMemoryCache,
  getCompetitionStatsBucket,
  saveCompetitionStatsBucket,
  recordMatchStats,
  resetStoredPlayerStats,
  clearPendingPlayerStatsForSeed,
  STATS_KEYS,
} from '../playerStats';
import {
  setActiveGameSeed,
  wipeGameSave,
  wipeAllGameSaves,
  clearStorageCache,
  getItemForCurrentSave,
  setItemForCurrentSave,
} from '../saveManager';
import { flushStorageNow } from '../../platform/storageFactory';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { getCompleteClubRoster, clearRosterMemoryCache } from '../players';
import { simulateFullMatch } from '../matchSimulator';
import { ScheduledMatch } from '../../types';

class InstrumentedMockStorage {
  store = new Map<string, string>();
  writeCounts = new Map<string, number>();

  getItem(k: string) {
    return this.store.has(k) ? this.store.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.store.set(k, String(v));
    this.writeCounts.set(k, (this.writeCounts.get(k) || 0) + 1);
  }
  removeItem(k: string) {
    this.store.delete(k);
  }
  clear() {
    this.store.clear();
    this.writeCounts.clear();
  }
  key(i: number) {
    return Array.from(this.store.keys())[i] ?? null;
  }
  get length() {
    return this.store.size;
  }
}

const mockLS = new InstrumentedMockStorage();
(globalThis as any).localStorage = mockLS;
(globalThis as any).window = { localStorage: mockLS };

let passed = 0;
let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log('  PASS:', msg);
    passed++;
  } else {
    console.error('  FAIL:', msg);
    failed++;
  }
}

async function run() {
  console.log('=== FASE 4B — PLAYER STATS CACHE, BATCHING & FAST ROSTER CLONE ===');

  const guateClubs = ALL_DATABASE_CLUBS.filter(c => c.leagueId === 'guatemala');
  const clubA = guateClubs[0];
  const clubB = guateClubs[1];
  const clubC = guateClubs[2];
  const clubD = guateClubs[3];

  const match1: ScheduledMatch = {
    id: 'fase4b_m1',
    leagueId: 'guatemala',
    round: 1,
    week: 1,
    homeTeam: clubA,
    awayTeam: clubB,
    stadium: clubA.stadium,
    status: 'SCHEDULED',
    competitionType: 'LIGA',
    competitionName: 'Liga Nacional',
    roundName: 'Jornada 1',
    date: '10 Julio 2026',
  };
  const match2: ScheduledMatch = {
    id: 'fase4b_m2',
    leagueId: 'guatemala',
    round: 1,
    week: 1,
    homeTeam: clubC,
    awayTeam: clubD,
    stadium: clubC.stadium,
    status: 'SCHEDULED',
    competitionType: 'LIGA',
    competitionName: 'Liga Nacional',
    roundName: 'Jornada 1',
    date: '10 Julio 2026',
  };

  // Pre-simulate 2 matches so both unbatched and batched record identical MatchStates
  setActiveGameSeed('4001');
  const sim1 = simulateFullMatch(match1, getCompleteClubRoster(clubA), getCompleteClubRoster(clubB), clubA.id);
  const sim2 = simulateFullMatch(match2, getCompleteClubRoster(clubC), getCompleteClubRoster(clubD), clubA.id);

  // 1. Unbatched baseline
  mockLS.clear();
  wipeAllGameSaves();
  clearStorageCache();
  clearPlayerStatsMemoryCache();
  setActiveGameSeed('4001');
  resetStoredPlayerStats();
  mockLS.writeCounts.clear();

  const origRandom = Math.random;
  const makeRng = () => { let s = 123456; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  Math.random = makeRng();
  recordMatchStats(sim1.matchState, ALL_DATABASE_CLUBS);
  recordMatchStats(sim2.matchState, ALL_DATABASE_CLUBS);
  Math.random = origRandom;
  const unbatchedRaw = getItemForCurrentSave(STATS_KEYS.LIGA);
  const unbatchedWrites = Array.from(mockLS.writeCounts.entries())
    .filter(([k]) => k.includes(STATS_KEYS.LIGA))
    .reduce((acc, [, n]) => acc + n, 0);

  // 2. Batched execution
  mockLS.clear();
  wipeAllGameSaves();
  clearStorageCache();
  clearPlayerStatsMemoryCache();
  setActiveGameSeed('4002');
  resetStoredPlayerStats();
  mockLS.writeCounts.clear();

  Math.random = makeRng();
  beginPlayerStatsBatch();
  recordMatchStats(sim1.matchState, ALL_DATABASE_CLUBS);
  recordMatchStats(sim2.matchState, ALL_DATABASE_CLUBS);
  const midBatchWrites = Array.from(mockLS.writeCounts.entries())
    .filter(([k]) => k.includes(STATS_KEYS.LIGA))
    .reduce((acc, [, n]) => acc + n, 0);
  endPlayerStatsBatch();
  Math.random = origRandom;

  const batchedRaw = getItemForCurrentSave(STATS_KEYS.LIGA);
  const batchedWrites = Array.from(mockLS.writeCounts.entries())
    .filter(([k]) => k.includes(STATS_KEYS.LIGA))
    .reduce((acc, [, n]) => acc + n, 0);

  assert(unbatchedWrites === 2, `Unbatched wrote stats_LIGA 2 times (got ${unbatchedWrites})`);
  assert(midBatchWrites === 0, `During active batch, 0 writes occurred (got ${midBatchWrites})`);
  assert(batchedWrites === 1, `After endPlayerStatsBatch, exactly 1 write occurred (got ${batchedWrites})`);
  assert(batchedRaw === unbatchedRaw, 'Batched persisted JSON is 100% byte-for-byte identical to unbatched');

  // 3. Before-flush hook flushes dirty batch on flushStorageNow()
  beginPlayerStatsBatch();
  const bucket = getCompetitionStatsBucket('COPA_NACIONAL');
  bucket.processedMatchIds.push('hook_test_match');
  saveCompetitionStatsBucket('COPA_NACIONAL', bucket);
  await flushStorageNow();
  endPlayerStatsBatch();
  const copaRaw = getItemForCurrentSave(STATS_KEYS.COPA_NACIONAL);
  assert(!!copaRaw && copaRaw.includes('hook_test_match'), 'flushStorageNow() flushed dirty stats batch via before-flush hook');

  // 4. External storage mutation invalidates cache
  setItemForCurrentSave(STATS_KEYS.INTERNACIONAL, JSON.stringify({ processedMatchIds: ['ext_m1'], statsMap: {} }));
  const intBucket = getCompetitionStatsBucket('INTERNACIONAL');
  assert(intBucket.processedMatchIds.includes('ext_m1'), 'External storage update invalidates memory cache');

  // 5. Fast roster clone isolation (P1 #5)
  clearRosterMemoryCache();
  const r1 = getCompleteClubRoster(clubA);
  const origName = r1[0].name;
  const origAgentName = r1[0].agent?.name;
  r1[0].name = 'MUTATED_NAME';
  if (r1[0].agent) r1[0].agent.name = 'MUTATED_AGENT';
  r1.push({ ...r1[0], id: 'fake_player' });

  const r2 = getCompleteClubRoster(clubA);
  assert(r2[0].name === origName, 'Fast roster clone isolates Player primitive fields');
  assert(r2[0].agent?.name === origAgentName, 'Fast roster clone isolates nested PlayerAgent object');
  assert(r2.length === r1.length - 1, 'Fast roster clone isolates array mutations');

  // 6. Seed switch flushes the previous seed's pending batch
  mockLS.clear();
  wipeAllGameSaves();
  clearStorageCache();
  clearPlayerStatsMemoryCache();
  setActiveGameSeed('5001');
  resetStoredPlayerStats();
  beginPlayerStatsBatch();
  const pendingLiga = getCompetitionStatsBucket('LIGA');
  pendingLiga.processedMatchIds.push('seed_switch_pending_match');
  saveCompetitionStatsBucket('LIGA', pendingLiga);
  setActiveGameSeed('5002');
  setActiveGameSeed('5001');
  const switchedRaw = getItemForCurrentSave(STATS_KEYS.LIGA);
  assert(!!switchedRaw && switchedRaw.includes('seed_switch_pending_match'), 'Switching seeds flushes the previous seed pending stats batch');
  endPlayerStatsBatch();

  // 7. wipeGameSave drops pending in-memory batches so flush cannot resurrect them
  mockLS.clear();
  wipeAllGameSaves();
  clearStorageCache();
  clearPlayerStatsMemoryCache();
  setActiveGameSeed('6001');
  resetStoredPlayerStats();
  beginPlayerStatsBatch();
  const wipeBucket = getCompetitionStatsBucket('LIGA');
  wipeBucket.processedMatchIds.push('wipe_pending_match');
  saveCompetitionStatsBucket('LIGA', wipeBucket);
  wipeGameSave('6001');
  await flushStorageNow();
  endPlayerStatsBatch();
  const wipedRaw = getItemForCurrentSave(STATS_KEYS.LIGA);
  assert(!wipedRaw || !wipedRaw.includes('wipe_pending_match'), 'wipeGameSave drops pending stats so pre-flush cannot resurrect wiped data');
  clearPendingPlayerStatsForSeed('6001');

  console.log(`\nResultado Fase 4B test: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

void run();
