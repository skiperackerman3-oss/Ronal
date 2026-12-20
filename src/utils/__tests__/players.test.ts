import {
  getCompleteClubRoster,
  saveClubRoster,
  saveCompleteClubRoster,
  clearRosterMemoryCache,
  rosterMemoryCache,
  RosterCacheEntry
} from '../players';
import {
  setActiveGameSeed,
  getActiveGameSeed,
  hasActiveGame,
  getItemForCurrentSave,
  setItemForCurrentSave,
  clearStorageCache
} from '../saveManager';
import { ALL_DATABASE_CLUBS } from '../../data/clubs';
import { Player, ClubProfile } from '../../types';

// Mock localStorage if running in an environment without native localStorage
class LocalStorageMock {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }
}

if (typeof globalThis.localStorage === 'undefined' || !globalThis.localStorage.getItem) {
  (globalThis as any).localStorage = new LocalStorageMock();
}

// Colors for terminal output
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';
const RESET = '\x1b[0m';

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ${GREEN}✓${RESET} ${testName}`);
    passedTests++;
  } else {
    console.error(`  ${RED}✗ FAIL:${RESET} ${testName} ${detail ? `(${detail})` : ''}`);
    failedTests++;
  }
}

console.log(`${BLUE}====================================================${RESET}`);
console.log(`${BLUE}   FASE 1.8: PRUEBAS DE AISLAMIENTO DE ROSTER CACHE  ${RESET}`);
console.log(`${BLUE}====================================================${RESET}`);

const sampleClub: ClubProfile = ALL_DATABASE_CLUBS[0] || {
  id: 'club_municipal',
  name: 'CSD Municipal',
  shortName: 'Municipal',
  alias: 'Rojos',
  leagueId: 'guatemala',
  leagueName: 'Liga Nacional',
  country: 'Guatemala',
  countryFlag: '🇬🇹',
  department: 'Guatemala',
  city: 'Ciudad de Guatemala',
  stadium: 'El Trébol',
  stadiumCapacity: '10,000',
  budgetFormatted: '$500,000',
  wageBudgetFormatted: '$30,000',
  primaryColor: '#e11d48',
  secondaryColor: '#1e3a8a',
  rating: 64,
  titles: 31,
  realReferenceHint: 'CSD Municipal'
};

// ----------------------------------------------------
// SUITE 1: REUTILIZACIÓN DE CACHÉ EN LA MISMA PARTIDA
// ----------------------------------------------------
console.log(`\n${YELLOW}1. Reutilización de Caché en la Misma Partida Activa${RESET}`);

localStorage.clear();
clearStorageCache();
clearRosterMemoryCache();
setActiveGameSeed('save_session_alpha');

assert(hasActiveGame() === true, 'hasActiveGame() es true para save_session_alpha');
assert(getActiveGameSeed() === 'save_session_alpha', 'getActiveGameSeed() devuelve save_session_alpha');

const rosterAlpha1 = getCompleteClubRoster(sampleClub);
assert(Array.isArray(rosterAlpha1) && rosterAlpha1.length >= 23, 'getCompleteClubRoster devuelve plantilla completa (>=23 jugadores)');

const expectedCacheKeyAlpha = `save_session_alpha::${sampleClub.id}`;
const cacheEntryAlpha = rosterMemoryCache[expectedCacheKeyAlpha];

assert(cacheEntryAlpha !== undefined, 'La entrada de caché existe para la clave de la sesión activa');
assert(cacheEntryAlpha?.seed === 'save_session_alpha', 'La entrada de caché tiene el seed correcto');
assert(cacheEntryAlpha?.clubId === sampleClub.id, 'La entrada de caché tiene el clubId correcto');

const rosterAlpha2 = getCompleteClubRoster(sampleClub);
assert(rosterAlpha2.length === rosterAlpha1.length, 'Segunda lectura reutiliza la plantilla');
assert(rosterAlpha2[0].id === rosterAlpha1[0].id, 'Los IDs coinciden exactamente en lecturas consecutivas');

// Inmutabilidad por clonación
rosterAlpha2[0].name = 'MUTATED_NAME_TEST';
const rosterAlpha3 = getCompleteClubRoster(sampleClub);
assert(rosterAlpha3[0].name !== 'MUTATED_NAME_TEST', 'La caché no sufre mutaciones externas accidentales en memoria');

// ----------------------------------------------------
// SUITE 2: AISLAMIENTO ESTRICTO ENTRE PARTIDAS DISTINTAS
// ----------------------------------------------------
console.log(`\n${YELLOW}2. Aislamiento Estricto: Cambio de Semilla Impide Reutilización${RESET}`);

// Guardamos una plantilla modificada en save_session_alpha
const customPlayerAlpha: Player = {
  ...rosterAlpha1[0],
  id: 'player_alpha_custom_999',
  name: 'Capitán Alfa Legendario',
  rating: 77,
  isStarter: true
};
const customRosterAlpha = [customPlayerAlpha, ...rosterAlpha1.slice(1)];
saveClubRoster(sampleClub.id, customRosterAlpha);

const verifyAlphaSaved = getCompleteClubRoster(sampleClub);
assert(verifyAlphaSaved.some(p => p.id === 'player_alpha_custom_999'), 'Partida Alfa contiene al jugador personalizado');

// Cambiamos a una partida totalmente distinta: save_session_beta
setActiveGameSeed('save_session_beta');
assert(getActiveGameSeed() === 'save_session_beta', 'Activa cambiada a save_session_beta');

const rosterBeta = getCompleteClubRoster(sampleClub);
assert(
  !rosterBeta.some(p => p.id === 'player_alpha_custom_999'),
  'Cambio de semilla IMPIDE reutilizar plantilla de la partida anterior (no contiene jugador de Alfa)'
);

const expectedCacheKeyBeta = `save_session_beta::${sampleClub.id}`;
assert(rosterMemoryCache[expectedCacheKeyBeta] !== undefined, 'Nueva sesión Beta crea su propia entrada de caché independiente');
assert(rosterMemoryCache[expectedCacheKeyBeta]?.seed === 'save_session_beta', 'Entrada en Beta etiquetada con seed save_session_beta');
assert(rosterMemoryCache[expectedCacheKeyAlpha] === undefined, 'Entradas de caché de Alfa fueron invalidadas tras transición de partida');

// Guardamos un jugador en Beta
const customPlayerBeta: Player = {
  ...rosterBeta[0],
  id: 'player_beta_custom_888',
  name: 'Estrella Beta Única',
  rating: 79,
  isStarter: true
};
const customRosterBeta = [customPlayerBeta, ...rosterBeta.slice(1)];
saveClubRoster(sampleClub.id, customRosterBeta);

const verifyBetaSaved = getCompleteClubRoster(sampleClub);
assert(verifyBetaSaved.some(p => p.id === 'player_beta_custom_888'), 'Partida Beta contiene a su jugador personalizado');

// Volvemos a Alfa: debe recuperar el estado persistido de Alfa sin contaminación de Beta
setActiveGameSeed('save_session_alpha');
const restoredAlpha = getCompleteClubRoster(sampleClub);
assert(
  restoredAlpha.some(p => p.id === 'player_alpha_custom_999'),
  'Al volver a Alfa, se restaura la plantilla de Alfa desde almacenamiento persistente'
);
assert(
  !restoredAlpha.some(p => p.id === 'player_beta_custom_888'),
  'Al volver a Alfa, NO hay contaminación de datos de Beta'
);

// ----------------------------------------------------
// SUITE 3: SIN PARTIDA ACTIVA NO SE SIRVE CONTENIDO OBSOLETO
// ----------------------------------------------------
console.log(`\n${YELLOW}3. Comportamiento Sin Partida Activa (No Servir Contenido Obsoleto)${RESET}`);

setActiveGameSeed(null);
assert(hasActiveGame() === false, 'hasActiveGame() es false cuando seed es null');

const rosterNoGame = getCompleteClubRoster(sampleClub);
assert(
  !rosterNoGame.some(p => p.id === 'player_alpha_custom_999' || p.id === 'player_beta_custom_888'),
  'Sin partida activa no se sirve ningún jugador de partidas previas'
);
assert(
  Object.keys(rosterMemoryCache).length === 0,
  'Sin partida activa, la caché en memoria permanece vacía y no aloja entradas obsoletas'
);

// Intentar guardar sin partida activa debe rechazarse silenciosamente sin contaminar
saveClubRoster(sampleClub.id, customRosterAlpha);
assert(
  Object.keys(rosterMemoryCache).length === 0,
  'saveClubRoster sin partida activa no crea entradas en caché'
);

// ----------------------------------------------------
// SUITE 4: clearRosterMemoryCache LIMPIA SIN TOCAR ALMACENAMIENTO
// ----------------------------------------------------
console.log(`\n${YELLOW}4. clearRosterMemoryCache Limpia Caché sin Tocar Almacenamiento Persistente${RESET}`);

setActiveGameSeed('save_session_persist_test');
const customPersistPlayer: Player = {
  ...sampleClub.players?.[0] || rosterAlpha1[0],
  id: 'persisted_striker_111',
  name: 'Goleador Persistente',
  rating: 74,
  isStarter: true
};
const customPersistRoster = [customPersistPlayer, ...rosterAlpha1.slice(1)];
saveClubRoster(sampleClub.id, customPersistRoster);

// Verificar presencia en memoria y almacenamiento
const cacheKeyPersist = `save_session_persist_test::${sampleClub.id}`;
assert(rosterMemoryCache[cacheKeyPersist] !== undefined, 'Roster está en memoria antes de clearRosterMemoryCache');
assert(getItemForCurrentSave(`roster_${sampleClub.id}`) !== null, 'Roster está persistido en almacenamiento');

// Limpiar memoria
clearRosterMemoryCache();
assert(Object.keys(rosterMemoryCache).length === 0, 'clearRosterMemoryCache vació completamente la memoria');

// Verificar que el almacenamiento persistente permanece 100% intacto
const persistedStrAfterClear = getItemForCurrentSave(`roster_${sampleClub.id}`);
assert(persistedStrAfterClear !== null, 'El almacenamiento persistente NO fue borrado ni modificado');
const parsedPersisted = JSON.parse(persistedStrAfterClear!);
assert(
  parsedPersisted.some((p: any) => p.id === 'persisted_striker_111'),
  'Los datos del jugador persistente se conservan intactos en almacenamiento'
);

// getCompleteClubRoster debe rehidratar desde almacenamiento persistente
const reloadedRoster = getCompleteClubRoster(sampleClub);
assert(
  reloadedRoster.some(p => p.id === 'persisted_striker_111'),
  'getCompleteClubRoster rehidrata exitosamente desde almacenamiento tras limpieza de caché'
);
assert(
  rosterMemoryCache[cacheKeyPersist] !== undefined,
  'La caché en memoria se repuebla para la partida activa tras la rehidratación'
);

// ----------------------------------------------------
// SUITE 5: COHERENCIA ENTRE saveCompleteClubRoster Y getCompleteClubRoster
// ----------------------------------------------------
console.log(`\n${YELLOW}5. Coherencia entre saveCompleteClubRoster y getCompleteClubRoster${RESET}`);

const customSavedViaAlias: Player = {
  ...reloadedRoster[0],
  id: 'alias_saved_player_222',
  name: 'Fichaje Vía Alias',
  rating: 75,
  isStarter: true
};
const rosterViaAlias = [customSavedViaAlias, ...reloadedRoster.slice(1)];

saveCompleteClubRoster(sampleClub.id, rosterViaAlias);
const fetchedAfterAliasSave = getCompleteClubRoster(sampleClub);

assert(
  fetchedAfterAliasSave.some(p => p.id === 'alias_saved_player_222'),
  'saveCompleteClubRoster guarda y sincroniza correctamente con getCompleteClubRoster'
);
assert(
  rosterMemoryCache[cacheKeyPersist]?.roster.some(p => p.id === 'alias_saved_player_222') === true,
  'Entrada en memoria refleja el nuevo fichaje de inmediato'
);

console.log(`${BLUE}====================================================${RESET}`);
console.log(`RESUMEN: ${GREEN}${passedTests} superadas${RESET}, ${failedTests > 0 ? `${RED}${failedTests} fallidas${RESET}` : `${GREEN}0 fallidas${RESET}`}`);
console.log(`${BLUE}====================================================${RESET}`);

if (failedTests > 0) {
  process.exit(1);
}
