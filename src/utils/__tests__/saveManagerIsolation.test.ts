import {
  setActiveGameSeed,
  getActiveGameSeed,
  getItemForCurrentSave,
  setItemForCurrentSave,
  removeItemForCurrentSave,
  wipeGameSave,
  wipeAllGameSaves,
  clearStorageCache
} from '../saveManager';
import {
  getClubTreasury,
  initializeClubTreasury,
  creditClubTreasury,
  getClubFinancialLogs
} from '../../services/treasuryService';
import {
  saveSavedRecordedResults,
  getSavedRecordedResults,
  getSingleCupStateFromStorage,
  saveSingleCupTournamentState,
  clearCupEngineMemoryCache
} from '../cupTournamentEngine';
import { getBlockedMatches, saveBlockedMatch, clearBlockedMatchesCache } from '../blockedMatchesManager';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';

class MockLocalStorage {
  private store = new Map<string, string>();
  public failNextSetItem: Error | null = null;
  public failCountRemaining = 0;

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    if (this.failNextSetItem && this.failCountRemaining > 0) {
      this.failCountRemaining--;
      const err = this.failNextSetItem;
      if (this.failCountRemaining === 0) {
        this.failNextSetItem = null;
      }
      throw err;
    }
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  get length(): number {
    return this.store.size;
  }

  keys(): string[] {
    return Array.from(this.store.keys());
  }
}

const mockLS = new MockLocalStorage();
(globalThis as any).localStorage = mockLS;
(globalThis as any).window = { localStorage: mockLS };

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log(`  ✅ ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ ${msg}`);
    failed++;
  }
}

console.log('===================================================================');
console.log('  ETAPA 1 — PRUEBAS DE AISLAMIENTO DE GUARDADO Y CACHÉ');
console.log('===================================================================');

// 1. Aislamiento estricto entre semillas similares ('1' vs '10' vs '100')
console.log('\n[1] Aislamiento entre semillas similares ("1", "10", "100") y wipeGameSave("1")');
mockLS.clear();
clearStorageCache();
clearCupEngineMemoryCache();
clearBlockedMatchesCache();

const club = ALL_DATABASE_CLUBS.find(c => c.leagueId === 'guatemala') || ALL_DATABASE_CLUBS[0];

setActiveGameSeed('1');
setItemForCurrentSave('game_round', '3');
initializeClubTreasury(club.id, 111000, true);
saveSavedRecordedResults({ m1: { homeScore: 1, awayScore: 0 } });

setActiveGameSeed('10');
setItemForCurrentSave('game_round', '10');
initializeClubTreasury(club.id, 222000, true);
saveSavedRecordedResults({ m10: { homeScore: 2, awayScore: 1 } });

setActiveGameSeed('100');
setItemForCurrentSave('game_round', '15');
initializeClubTreasury(club.id, 333000, true);
saveSavedRecordedResults({ m100: { homeScore: 3, awayScore: 2 } });

// Verify cup engine cache isolation across seeds WITHOUT manual clear
setActiveGameSeed('10');
assert(getSavedRecordedResults().m10?.homeScore === 2 && !getSavedRecordedResults().m100, 'Seed "10" lee solo sus recorded_results');

setActiveGameSeed('100');
assert(getSavedRecordedResults().m100?.homeScore === 3 && !getSavedRecordedResults().m10, 'Seed "100" lee solo sus recorded_results');

// Wipe seed "1" — MUST NOT touch "10" or "100"
wipeGameSave('1');

assert(mockLS.getItem('cm_1_game_round') === null, 'cm_1_game_round eliminado tras wipeGameSave("1")');
assert(mockLS.getItem(`cm_1_treasury_${club.id}`) === null, 'Tesorería de seed "1" eliminada');
assert(mockLS.getItem('cm_10_game_round') === '10', 'cm_10_game_round intacto tras wipeGameSave("1")');
assert(mockLS.getItem('cm_100_game_round') === '15', 'cm_100_game_round intacto tras wipeGameSave("1")');

setActiveGameSeed('10');
assert(getItemForCurrentSave('game_round') === '10', 'Carga de seed "10" intacta (round=10)');
assert(getClubTreasury(club.id) === 222000, 'Tesorería de seed "10" intacta (222000)');

setActiveGameSeed('100');
assert(getItemForCurrentSave('game_round') === '15', 'Carga de seed "100" intacta (round=15)');
assert(getClubTreasury(club.id) === 333000, 'Tesorería de seed "100" intacta (333000)');

// 2. Orden de escritura de storageCache ante fallo de localStorage.setItem
console.log('\n[2] Orden de escritura de storageCache ante fallo de localStorage.setItem');
setActiveGameSeed('cache_fail_seed');
setItemForCurrentSave('game_round', '5');
assert(getItemForCurrentSave('game_round') === '5', 'Valor inicial persistido y cacheado correctamente ("5")');

// Simulate generic failure on setItem
const origConsoleError = console.error;
let loggedErrors = 0;
console.error = (..._args: any[]) => {
  loggedErrors++;
};

let threwGeneric = false;
mockLS.failNextSetItem = new Error('Simulated storage write failure');
mockLS.failCountRemaining = 1;
try {
  setItemForCurrentSave('game_round', '99');
} catch {
  threwGeneric = true;
}

// Restore console.error before assertions
console.error = origConsoleError;

assert(threwGeneric, 'setItemForCurrentSave propaga error cuando localStorage.setItem falla');
assert(loggedErrors > 0, 'setItemForCurrentSave registra el error con console.error (no catch silencioso)');
assert(getItemForCurrentSave('game_round') === '5', 'storageCache NO se contaminó con "99" tras fallo de setItem');
assert(mockLS.getItem('cm_cache_fail_seed_game_round') === '5', 'localStorage mantiene el valor previo ("5")');

// Simulate QuotaExceededError where retry after purging transient_ succeeds
setItemForCurrentSave('transient_junk', 'x'.repeat(100));
const quotaErr: any = new Error('Quota exceeded');
quotaErr.name = 'QuotaExceededError';
mockLS.failNextSetItem = quotaErr;
mockLS.failCountRemaining = 1; // First call fails with quota, retry after purge succeeds

let threwOnRecoverableQuota = false;
try {
  setItemForCurrentSave('game_round', '6');
} catch {
  threwOnRecoverableQuota = true;
}
assert(!threwOnRecoverableQuota, 'Recuperación tras purga de transient_ en QuotaExceededError exitosa');
assert(getItemForCurrentSave('game_round') === '6', 'Valor actualizado a "6" tras recuperación de cuota');
assert(mockLS.getItem('cm_cache_fail_seed_transient_junk') === null, 'Clave transient_ purgada durante recuperación');

// Simulate unrecoverable QuotaExceededError (both attempts fail)
console.error = (..._args: any[]) => {
  loggedErrors++;
};
const quotaErr2: any = new Error('Quota exceeded permanently');
quotaErr2.name = 'QuotaExceededError';
mockLS.failNextSetItem = quotaErr2;
mockLS.failCountRemaining = 2; // Fails both initial and retry
let threwUnrecoverableQuota = false;
try {
  setItemForCurrentSave('game_round', '77');
} catch {
  threwUnrecoverableQuota = true;
}
console.error = origConsoleError;
assert(threwUnrecoverableQuota, 'QuotaExceededError irrecuperable se propaga limpiamente');
assert(getItemForCurrentSave('game_round') === '6', 'storageCache conserva "6" ante QuotaExceededError irrecuperable');

// 3. Ciclo completo multi-partida: crear, guardar, cargar, reiniciar sin fugas de tesorería/logs y eliminar
console.log('\n[3] Ciclo multi-partida y reset sin fugas de tesorería/logs');
mockLS.clear();
clearStorageCache();
clearCupEngineMemoryCache();
clearBlockedMatchesCache();

// Partida A
const seedA = '5001';
mockLS.setItem('cm_game_seed', seedA);
mockLS.setItem('cm_saved_club', club.id);
setActiveGameSeed(seedA);
initializeClubTreasury(club.id, 400000, true);
creditClubTreasury({ clubId: club.id, amountUSD: 75000, description: 'Premio Partida A', leagueId: club.leagueId });
saveBlockedMatch({ matchId: 'match_A_blocked', status: 'BLOCKED', blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER' });
const cupA = getSingleCupStateFromStorage('copa_guatemala', 5001);
cupA.championTeamName = 'CAMPEON_A';
saveSingleCupTournamentState('copa_guatemala', cupA);

assert(getClubTreasury(club.id) === 475000, 'Partida A guarda tesorería 475000');
assert(getClubFinancialLogs(club.id).length === 1, 'Partida A guarda 1 log financiero');
assert(Object.keys(getBlockedMatches()).length === 1, 'Partida A guarda 1 partido bloqueado');

// Simular resetAllToCleanGame (orden corregido: wipeAllGameSaves -> limpiar cachés -> setActiveGameSeed(newSeed) -> initializeClubTreasury)
wipeAllGameSaves();
assert(getActiveGameSeed() === '', 'wipeAllGameSaves limpia inMemoryActiveSeed y localStorage');
clearStorageCache();
clearCupEngineMemoryCache();
clearBlockedMatchesCache();

const seedReset = '6002';
mockLS.setItem('cm_game_seed', seedReset);
setActiveGameSeed(seedReset);
initializeClubTreasury(club.id, 390000, true);

const keysAfterReset = mockLS.keys();
const leakedOldSeedKeys = keysAfterReset.filter(k => k.startsWith(`cm_${seedA}_`));
assert(leakedOldSeedKeys.length === 0, 'CERO claves fugadas bajo la semilla anterior tras reset');
assert(getClubTreasury(club.id) === 390000, 'Tesorería tras reset es exactamente el presupuesto base (390000)');
assert(getClubFinancialLogs(club.id).length === 0, 'Logs financieros tras reset están vacíos (0)');
assert(Object.keys(getBlockedMatches()).length === 0, 'Partidos bloqueados tras reset están vacíos (0)');

// Verificar que cupTournamentEngine no devuelve el estado de Partida A
const cupReset = getSingleCupStateFromStorage('copa_guatemala', 6002);
assert(cupReset.championTeamName !== 'CAMPEON_A', 'Caché de cupTournamentEngine aislada entre partidas');

// Eliminar semilla de reset
wipeGameSave(seedReset);
assert(mockLS.getItem(`cm_${seedReset}_treasury_${club.id}`) === null, 'wipeGameSave(seedReset) elimina correctamente la partida');

// Remove item test
setActiveGameSeed('7003');
setItemForCurrentSave('temp_test_key', 'abc');
assert(getItemForCurrentSave('temp_test_key') === 'abc', 'Escritura y lectura básica con seed 7003');
removeItemForCurrentSave('temp_test_key');
assert(getItemForCurrentSave('temp_test_key') === null, 'removeItemForCurrentSave elimina de localStorage y storageCache');

console.log('\n===================================================================');
console.log(`  RESUMEN: ${passed} pasadas | ${failed} falladas`);
console.log('===================================================================');

if (failed > 0) {
  process.exit(1);
}
process.exit(0);
