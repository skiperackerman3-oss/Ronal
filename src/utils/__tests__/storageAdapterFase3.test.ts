import {
  setActiveGameSeed,
  getActiveGameSeed,
  getItemForCurrentSave,
  setItemForCurrentSave,
  wipeGameSave,
  wipeAllGameSaves,
  clearStorageCache,
  getGlobalStorageItem,
  setGlobalStorageItem
} from '../saveManager';
import { WebLocalStorageAdapter } from '../../platform/webLocalStorageAdapter';
import { CapacitorFilesystemAdapter } from '../../platform/capacitorFilesystemAdapter';
import type { StorageFilesystem } from '../../platform/storageFilesystem';
import {
  checksumEntries,
  isValidGameSeed,
  parseAndValidatePartitionDocument,
  buildPartitionDocument
} from '../../platform/storageChecksum';
import {
  resetStorageAdapterForTests,
  setStorageAdapter,
  getStorageAdapter
} from '../../platform/storageFactory';
import { snapshotLocalStorageForMigration } from '../../platform/storageMigration';

class MockLocalStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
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

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  get length(): number {
    return this.store.size;
  }

  dump(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.store.entries()) {
      out[k] = v;
    }
    return out;
  }
}

class MemoryFilesystem implements StorageFilesystem {
  files = new Map<string, string>();
  dirs = new Set<string>(['', 'saves']);

  private normalize(path: string): string {
    return path.replace(/^\.\//, '').replace(/\/+$/, '');
  }

  async readFile(path: string): Promise<string | null> {
    const key = this.normalize(path);
    return this.files.has(key) ? this.files.get(key)! : null;
  }

  async writeFile(path: string, data: string): Promise<void> {
    const key = this.normalize(path);
    const parent = key.includes('/') ? key.slice(0, key.lastIndexOf('/')) : '';
    if (parent) this.dirs.add(parent);
    this.files.set(key, data);
  }

  async deleteFile(path: string): Promise<void> {
    this.files.delete(this.normalize(path));
  }

  async rename(from: string, to: string): Promise<void> {
    const src = this.normalize(from);
    const dest = this.normalize(to);
    if (!this.files.has(src)) {
      throw new Error(`ENOENT rename ${src}`);
    }
    if (this.files.has(dest)) {
      throw new Error(`EEXIST rename ${dest}`);
    }
    this.files.set(dest, this.files.get(src)!);
    this.files.delete(src);
  }

  async mkdir(path: string): Promise<void> {
    this.dirs.add(this.normalize(path));
  }

  async readdir(path: string): Promise<string[]> {
    const dir = this.normalize(path);
    const prefix = dir ? `${dir}/` : '';
    const names = new Set<string>();
    for (const file of this.files.keys()) {
      if (dir === '') {
        if (!file.includes('/')) names.add(file);
        else names.add(file.split('/')[0]);
      } else if (file.startsWith(prefix)) {
        const rest = file.slice(prefix.length);
        if (!rest.includes('/')) names.add(rest);
      }
    }
    for (const d of this.dirs) {
      if (dir === '' && d && !d.includes('/')) names.add(d);
      if (dir && d.startsWith(`${dir}/`)) {
        const rest = d.slice(dir.length + 1);
        if (rest && !rest.includes('/')) names.add(rest);
      }
    }
    return Array.from(names);
  }

  async exists(path: string): Promise<boolean> {
    const key = this.normalize(path);
    return this.files.has(key) || this.dirs.has(key);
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

function snapshotLS(): Record<string, string> {
  return mockLS.dump();
}

function lsUnchanged(before: Record<string, string>): boolean {
  const after = mockLS.dump();
  const beforeKeys = Object.keys(before).sort();
  const afterKeys = Object.keys(after).sort();
  if (beforeKeys.length !== afterKeys.length) return false;
  return beforeKeys.every(k => before[k] === after[k]);
}

async function createCapacitorAdapter(fs: MemoryFilesystem): Promise<CapacitorFilesystemAdapter> {
  const adapter = new CapacitorFilesystemAdapter(fs);
  await adapter.init();
  setStorageAdapter(adapter);
  clearStorageCache();
  return adapter;
}

async function run(): Promise<void> {
  console.log('===================================================================');
  console.log('  FASE 3 — PRUEBAS DE StorageAdapter');
  console.log('===================================================================');

  // 0. Checksum y validación de semilla
  console.log('\n[0] Checksum síncrono y validación estricta de semilla');
  assert(isValidGameSeed('c407486'), 'Semilla histórica c407486 es válida');
  assert(isValidGameSeed('6e60a46a'), 'Semilla histórica 6e60a46a es válida');
  assert(isValidGameSeed('1') && isValidGameSeed('10') && isValidGameSeed('100'), 'Semillas 1/10/100 son válidas');
  assert(!isValidGameSeed('bad_seed'), 'Semilla con underscore es rechazada por el patrón estricto');
  const sampleEntries = { b: '2', a: '1' };
  const doc = buildPartitionDocument('global', 1, sampleEntries);
  const parsed = parseAndValidatePartitionDocument(JSON.stringify(doc), 'global');
  assert(parsed.checksum === checksumEntries(sampleEntries), 'Checksum CRC32 determinista y verificable');

  // 1. Compatibilidad Web síncrona
  console.log('\n[1] Compatibilidad WebLocalStorageAdapter síncrono');
  resetStorageAdapterForTests();
  mockLS.clear();
  clearStorageCache();
  const web = new WebLocalStorageAdapter();
  await web.init();
  web.setItem('cm_game_seed', 'web-seed');
  assert(web.getItem('cm_game_seed') === 'web-seed', 'WebLocalStorageAdapter escribe y lee de forma síncrona');
  assert(mockLS.getItem('cm_game_seed') === 'web-seed', 'La escritura Web llega inmediatamente a localStorage');
  assert(web.hasPendingWrites() === false, 'WebLocalStorageAdapter no deja escrituras pendientes');
  web.removeItem('cm_game_seed');
  assert(web.getItem('cm_game_seed') === null, 'WebLocalStorageAdapter removeItem es síncrono');

  setStorageAdapter(web);
  setActiveGameSeed('web-save');
  setItemForCurrentSave('game_round', '7');
  assert(getItemForCurrentSave('game_round') === '7', 'saveManager sobre Web conserva lectura/escritura síncrona');
  assert(mockLS.getItem('cm_web-save_game_round') === '7', 'saveManager Web persiste en localStorage sin diferir');

  // 2. Migración de partidas antiguas
  console.log('\n[2] Migración de partidas antiguas c407486 y 6e60a46a');
  resetStorageAdapterForTests();
  mockLS.clear();
  mockLS.setItem('cm_game_seed', 'c407486');
  mockLS.setItem('cm_saved_club', 'rojos');
  mockLS.setItem('cm_season_year', '2026');
  mockLS.setItem('cm_tournament_type', 'Apertura');
  mockLS.setItem('cm_c407486_game_round', '4');
  mockLS.setItem('cm_c407486_treasury_rojos', '150000');
  mockLS.setItem('cm_6e60a46a_game_round', '9');
  mockLS.setItem('cm_6e60a46a_recorded_results', '{"m1":{"homeScore":2,"awayScore":1}}');
  mockLS.setItem('cup_state_legacy_copa', '{"id":"legacy"}');
  mockLS.setItem('player_league_stats_legacy', '{"p1":1}');
  mockLS.setItem('cm_cup_legacy_state', '{"cup":true}');
  const lsBeforeMigration = snapshotLS();
  const snap = snapshotLocalStorageForMigration();
  assert(snap.entries['cm_c407486_game_round'] === '4', 'Snapshot incluye partida c407486');
  assert(snap.entries['cm_6e60a46a_game_round'] === '9', 'Snapshot incluye partida 6e60a46a');

  const fsMigrate = new MemoryFilesystem();
  const migratedAdapter = await createCapacitorAdapter(fsMigrate);
  assert(migratedAdapter.getItem('cm_c407486_game_round') === '4', 'Tras migrar, c407486 conserva game_round=4');
  assert(migratedAdapter.getItem('cm_c407486_treasury_rojos') === '150000', 'Tras migrar, tesorería de c407486 intacta');
  assert(migratedAdapter.getItem('cm_6e60a46a_game_round') === '9', 'Tras migrar, 6e60a46a conserva game_round=9');
  assert(migratedAdapter.getItem('cm_6e60a46a_recorded_results') === '{"m1":{"homeScore":2,"awayScore":1}}', 'Tras migrar, recorded_results de 6e60a46a intactos');
  assert(migratedAdapter.getItem('cm_saved_club') === 'rojos', 'Clave global cm_saved_club migrada');
  assert(migratedAdapter.getItem('cup_state_legacy_copa') === '{"id":"legacy"}', 'Clave legacy cup_state_ migrada');
  assert(lsUnchanged(lsBeforeMigration), 'localStorage original permanece 100% intacto tras migración');
  const metaRaw = await fsMigrate.readFile('meta.json');
  assert(Boolean(metaRaw && metaRaw.includes('"migratedFromLocalStorage":true')), 'meta.json confirma migración fuera del prefijo cm_');
  assert(!(await fsMigrate.exists('cm_meta.json')), 'meta.json no usa prefijo cm_');

  const migratedAgain = new CapacitorFilesystemAdapter(fsMigrate);
  await migratedAgain.init();
  assert(migratedAgain.getItem('cm_c407486_game_round') === '4', 'Segunda init es idempotente y no pierde c407486');
  assert(lsUnchanged(lsBeforeMigration), 'Re-init no modifica localStorage');

  // 3. Interrupción de escrituras
  console.log('\n[3] Interrupción: *.tmp huérfano y corte a mitad de commit');
  const fsInterrupt = new MemoryFilesystem();
  mockLS.clear();
  const interruptAdapter = await createCapacitorAdapter(fsInterrupt);
  interruptAdapter.setItem('cm_game_seed', 'aaa111');
  interruptAdapter.setItem('cm_aaa111_game_round', '2');
  await interruptAdapter.flush();
  await fsInterrupt.writeFile('saves/cm_aaa111.json.tmp', '{"orphan":true}');
  await fsInterrupt.writeFile('global.json.tmp', '{"orphan":true}');
  const recoveredFromTmp = new CapacitorFilesystemAdapter(fsInterrupt);
  await recoveredFromTmp.init();
  assert(!(await fsInterrupt.exists('saves/cm_aaa111.json.tmp')), 'init() elimina *.tmp huérfano de saves');
  assert(!(await fsInterrupt.exists('global.json.tmp')), 'init() elimina *.tmp huérfano global');
  assert(recoveredFromTmp.getItem('cm_aaa111_game_round') === '2', 'Tras tmp huérfano, la partida previa sigue disponible');

  recoveredFromTmp.setInterruptAfterTmpWrite(true);
  recoveredFromTmp.setItem('cm_aaa111_game_round', '99');
  let cutFailed = false;
  try {
    await recoveredFromTmp.flush();
  } catch {
    cutFailed = true;
  }
  assert(cutFailed, 'Corte simulado a mitad de commit hace fallar flush');
  assert(recoveredFromTmp.hasPendingWrites(), 'La cola no se descarta tras el corte');
  const afterCut = new CapacitorFilesystemAdapter(fsInterrupt);
  await afterCut.init();
  assert(afterCut.getItem('cm_aaa111_game_round') === '2', 'Tras corte a mitad de commit se conserva el último P.json válido');

  // 4. Recuperación .bak y cuarentena .corrupt
  console.log('\n[4] Recuperación desde .bak y cuarentena .corrupt');
  const fsBak = new MemoryFilesystem();
  mockLS.clear();
  const bakAdapter = await createCapacitorAdapter(fsBak);
  bakAdapter.setItem('cm_bbb222_game_round', '3');
  bakAdapter.setItem('cm_ccc333_game_round', '8');
  bakAdapter.setItem('cm_game_seed', 'bbb222');
  await bakAdapter.flush();
  bakAdapter.setItem('cm_bbb222_game_round', '4');
  await bakAdapter.flush();
  assert(await fsBak.exists('saves/cm_bbb222.json.bak'), 'El protocolo atómico deja respaldo .bak');

  await fsBak.writeFile('saves/cm_bbb222.json', '{not-valid-json');
  const restored = new CapacitorFilesystemAdapter(fsBak);
  await restored.init();
  assert(restored.getItem('cm_bbb222_game_round') === '3', 'P.json corrupto se restaura desde .bak (valor previo confirmado)');
  assert(restored.getItem('cm_ccc333_game_round') === '8', 'La semilla ccc333 no se contamina al restaurar bbb222');

  await fsBak.writeFile('saves/cm_bbb222.json', '{broken');
  await fsBak.writeFile('saves/cm_bbb222.json.bak', '{also-broken');
  const quarantined = new CapacitorFilesystemAdapter(fsBak);
  await quarantined.init();
  assert(quarantined.getItem('cm_bbb222_game_round') === null, 'Si P.json y .bak fallan, la partición no se hidrata');
  const bakFiles = await fsBak.readdir('saves');
  assert(bakFiles.some(name => name.includes('cm_bbb222.json.corrupt.')), 'Partición irrecuperable se mueve a .corrupt.<timestamp>');
  assert(quarantined.getItem('cm_ccc333_game_round') === '8', 'Cuarentena de bbb222 no afecta a ccc333');
  assert(quarantined.getLastError() !== null, 'La cuarentena registra error persistente');

  // 5. Aislamiento 1 / 10 / 100
  console.log('\n[5] Aislamiento estricto de semillas 1, 10 y 100');
  const fsIso = new MemoryFilesystem();
  mockLS.clear();
  await createCapacitorAdapter(fsIso);

  setActiveGameSeed('1');
  setItemForCurrentSave('game_round', '3');
  setActiveGameSeed('10');
  setItemForCurrentSave('game_round', '10');
  setActiveGameSeed('100');
  setItemForCurrentSave('game_round', '15');
  await getStorageAdapter().flush();

  wipeGameSave('1');
  await getStorageAdapter().flush();

  setActiveGameSeed('1');
  clearStorageCache();
  assert(getItemForCurrentSave('game_round') === null, 'wipeGameSave("1") elimina la semilla 1');
  setActiveGameSeed('10');
  clearStorageCache();
  assert(getItemForCurrentSave('game_round') === '10', 'wipeGameSave("1") no toca la semilla 10');
  setActiveGameSeed('100');
  clearStorageCache();
  assert(getItemForCurrentSave('game_round') === '15', 'wipeGameSave("1") no toca la semilla 100');

  const isoReload = new CapacitorFilesystemAdapter(fsIso);
  await isoReload.init();
  setStorageAdapter(isoReload);
  setActiveGameSeed('10');
  clearStorageCache();
  assert(getItemForCurrentSave('game_round') === '10', 'Rehidratación conserva semilla 10');
  setActiveGameSeed('100');
  clearStorageCache();
  assert(getItemForCurrentSave('game_round') === '15', 'Rehidratación conserva semilla 100');

  // 6. Reset total sin resurrección
  console.log('\n[6] Reset total + re-init: cero resurrección desde localStorage');
  const fsReset = new MemoryFilesystem();
  mockLS.clear();
  mockLS.setItem('cm_game_seed', 'c407486');
  mockLS.setItem('cm_saved_club', 'rojos');
  mockLS.setItem('cm_c407486_game_round', '6');
  mockLS.setItem('cm_6e60a46a_game_round', '11');
  const lsBeforeReset = snapshotLS();
  await createCapacitorAdapter(fsReset);
  assert(getStorageAdapter().getItem('cm_c407486_game_round') === '6', 'Antes del reset la partida migrada existe');

  wipeAllGameSaves();
  await getStorageAdapter().flush();
  assert(getActiveGameSeed() === '', 'wipeAllGameSaves limpia la semilla activa');
  assert(getStorageAdapter().getItem('cm_c407486_game_round') === null, 'wipeAllGameSaves elimina partidas del adaptador');
  assert(await fsReset.exists('meta.json'), 'wipeAllGameSaves nunca borra meta.json');
  assert(lsUnchanged(lsBeforeReset), 'Reset no necesita borrar localStorage para evitar resurrección');

  const afterReset = new CapacitorFilesystemAdapter(fsReset);
  await afterReset.init();
  setStorageAdapter(afterReset);
  assert(afterReset.getItem('cm_c407486_game_round') === null, 'Re-init tras reset NO resucita c407486 desde localStorage');
  assert(afterReset.getItem('cm_6e60a46a_game_round') === null, 'Re-init tras reset NO resucita 6e60a46a desde localStorage');
  assert(afterReset.getItem('cm_saved_club') === null, 'Re-init tras reset NO resucita claves globales');
  const metaAfterReset = await fsReset.readFile('meta.json');
  assert(Boolean(metaAfterReset && metaAfterReset.includes('"migratedFromLocalStorage":true')), 'meta.json sobrevive al reset y bloquea re-migración');

  // 7. Cierre forzado, orden saves -> global, error persistente
  console.log('\n[7] Cierre forzado, orden de commit y error persistente');
  const fsClose = new MemoryFilesystem();
  mockLS.clear();
  const closeAdapter = await createCapacitorAdapter(fsClose);
  closeAdapter.clearCommitOrderLog();
  closeAdapter.setItem('cm_game_seed', 'ddd444');
  closeAdapter.setItem('cm_saved_club', 'rojos');
  closeAdapter.setItem('cm_ddd444_game_round', '5');
  closeAdapter.setItem('cm_eee555_game_round', '12');
  assert(closeAdapter.hasPendingWrites(), 'Sin flush hay cola pendiente (cierre forzado simulado)');
  await closeAdapter.flush();
  const order = closeAdapter.getCommitOrderLog();
  const lastSaveIdx = Math.max(order.lastIndexOf('saves/cm_ddd444'), order.lastIndexOf('saves/cm_eee555'));
  const globalIdx = order.lastIndexOf('global');
  assert(lastSaveIdx !== -1 && globalIdx !== -1 && lastSaveIdx < globalIdx, 'flush confirma saves/cm_<seed>.json ANTES que global.json');
  assert(!closeAdapter.hasPendingWrites(), 'Tras flush la cola queda vacía');

  const rehydrated = new CapacitorFilesystemAdapter(fsClose);
  await rehydrated.init();
  assert(rehydrated.getItem('cm_ddd444_game_round') === '5', 'Rehidratación recupera save ddd444');
  assert(rehydrated.getItem('cm_eee555_game_round') === '12', 'Rehidratación recupera save eee555');
  assert(rehydrated.getItem('cm_game_seed') === 'ddd444', 'Rehidratación recupera global.json');

  rehydrated.setFailWrites(true);
  rehydrated.setItem('cm_ddd444_game_round', '6');
  let writeFailed = false;
  try {
    await rehydrated.flush();
  } catch {
    writeFailed = true;
  }
  assert(writeFailed, 'Fallo de escritura hace fallar flush');
  assert(rehydrated.getLastError() !== null, 'getLastError() expone error persistente');
  assert(rehydrated.hasPendingWrites(), 'La cola se conserva tras error de escritura');
  let listenerCalled = false;
  rehydrated.onWriteError(() => {
    listenerCalled = true;
  });
  rehydrated.setItem('cm_ddd444_game_round', '7');
  try {
    await rehydrated.flush();
  } catch {
    // expected
  }
  assert(listenerCalled, 'onWriteError notifica el fallo persistente');
  rehydrated.clearLastError();
  assert(rehydrated.getLastError() === null, 'clearLastError limpia el estado de error');

  // Restaurar adaptador Web para no contaminar el proceso
  resetStorageAdapterForTests();
  mockLS.clear();
  clearStorageCache();

  console.log('\n===================================================================');
  console.log(`  RESUMEN: ${passed} pasadas | ${failed} falladas`);
  console.log('===================================================================');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch(err => {
  console.error('Fallo no controlado en storageAdapterFase3.test.ts:', err);
  process.exit(1);
});
