import {
  checksumEntries,
  GLOBAL_STORAGE_KEYS,
  isLegacyStorageKey,
  isManagedStorageKey,
  isMigrationComplete,
  STORAGE_SCHEMA_VERSION,
  type StorageMetaDocument
} from './storageChecksum';

export interface LocalStorageSnapshot {
  entries: Record<string, string>;
  keys: string[];
}

export interface MigrationTarget {
  readMeta(): Promise<StorageMetaDocument | null>;
  writeMeta(meta: StorageMetaDocument): Promise<void>;
  replaceAllEntries(entries: Record<string, string>): Promise<void>;
  readAllEntries(): Record<string, string>;
  flush(): Promise<void>;
}

function getLocalStorageOrNull(): Storage | null {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) {
      return null;
    }
    return localStorage;
  } catch (err) {
    console.error('[storageMigration] localStorage no disponible:', err);
    return null;
  }
}

/**
 * Paso 2: escanear localStorage SIN modificar ni borrar ninguna clave.
 */
export function snapshotLocalStorageForMigration(): LocalStorageSnapshot {
  const storage = getLocalStorageOrNull();
  const entries: Record<string, string> = {};
  if (!storage) {
    return { entries, keys: [] };
  }

  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key) continue;
    keys.push(key);
  }

  for (const globalKey of GLOBAL_STORAGE_KEYS) {
    const value = storage.getItem(globalKey);
    if (value !== null) {
      entries[globalKey] = value;
    }
  }

  for (const key of keys) {
    if (entries[key] !== undefined) continue;
    if (!isManagedStorageKey(key) && !isLegacyStorageKey(key)) continue;
    if (key.startsWith('cm_') || isLegacyStorageKey(key)) {
      const value = storage.getItem(key);
      if (value !== null) {
        entries[key] = value;
      }
    }
  }

  return { entries, keys: Object.keys(entries).sort() };
}

function verifyByteEquality(
  expected: Record<string, string>,
  actual: Record<string, string>
): void {
  const expectedKeys = Object.keys(expected).sort();
  const actualManagedKeys = Object.keys(actual)
    .filter(key => expected[key] !== undefined || isManagedStorageKey(key) || isLegacyStorageKey(key))
    .filter(key => expected[key] !== undefined)
    .sort();

  if (expectedKeys.length !== Object.keys(expected).length) {
    throw new Error('Conteo de claves de origen inconsistente');
  }

  if (expectedKeys.length !== actualManagedKeys.length) {
    throw new Error(
      `Verificación de migración falló: conteo origen=${expectedKeys.length} destino=${actualManagedKeys.length}`
    );
  }

  for (const key of expectedKeys) {
    if (actual[key] !== expected[key]) {
      throw new Error(`Verificación byte a byte falló para la clave "${key}"`);
    }
  }

  const expectedChecksum = checksumEntries(expected);
  const actualSubset: Record<string, string> = {};
  for (const key of expectedKeys) {
    actualSubset[key] = actual[key];
  }
  const actualChecksum = checksumEntries(actualSubset);
  if (expectedChecksum !== actualChecksum) {
    throw new Error('Verificación de checksum de migración falló');
  }
}

/**
 * Migración idempotente en 6 pasos desde localStorage hacia el backend de archivos.
 * Nunca modifica ni borra claves de localStorage. meta.json queda fuera del namespace cm_.
 */
export async function migrateFromLocalStorageIfNeeded(target: MigrationTarget): Promise<boolean> {
  // Paso 1: si meta.json confirma migración previa, no resucitar partidas.
  const existingMeta = await target.readMeta();
  if (isMigrationComplete(existingMeta)) {
    return false;
  }

  // Paso 2: snapshot de solo lectura.
  const snapshot = snapshotLocalStorageForMigration();

  // Paso 3: copiar al destino (el target aplica protocolo atómico en flush).
  // Un snapshot vacío no debe borrar particiones ya recuperadas en init().
  if (snapshot.keys.length > 0) {
    await target.replaceAllEntries(snapshot.entries);
    await target.flush();
  }

  // Paso 4: verificar 100% conteo + igualdad byte a byte + checksum.
  const hydrated = target.readAllEntries();
  verifyByteEquality(snapshot.entries, hydrated);

  // Paso 5: confirmar meta.json solo después de verificación completa.
  const meta: StorageMetaDocument = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    migratedFromLocalStorage: true,
    migratedAt: Date.now(),
    sourceKeyCount: snapshot.keys.length,
    sourceChecksum: checksumEntries(snapshot.entries)
  };
  await target.writeMeta(meta);

  // Paso 6: localStorage permanece intacto para rollback/reintento.
  return true;
}
