/**
 * Checksum síncrono puro (CRC32) y validación estricta de semillas.
 * Sin crypto.subtle: usable en init() y en el protocolo atómico de particiones.
 */

export const STORAGE_SCHEMA_VERSION = 1;

export const GAME_SEED_PATTERN = /^[A-Za-z0-9-]+$/;

export const GLOBAL_STORAGE_KEYS = [
  'cm_game_seed',
  'cm_saved_club',
  'cm_season_year',
  'cm_tournament_type'
] as const;

export type GlobalStorageKey = (typeof GLOBAL_STORAGE_KEYS)[number];

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

export function crc32(input: string): string {
  let crc = 0xffffffff;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    crc = CRC32_TABLE[(crc ^ (code & 0xff)) & 0xff] ^ (crc >>> 8);
    crc = CRC32_TABLE[(crc ^ ((code >>> 8) & 0xff)) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function canonicalEntriesPayload(entries: Record<string, string>): string {
  const keys = Object.keys(entries).sort();
  return keys.map(key => `${key.length}:${key}=${entries[key].length}:${entries[key]}`).join('\n');
}

export function checksumEntries(entries: Record<string, string>): string {
  return crc32(canonicalEntriesPayload(entries));
}

export function isValidGameSeed(seed: string): boolean {
  return typeof seed === 'string' && seed.length > 0 && GAME_SEED_PATTERN.test(seed);
}

export function isGlobalStorageKey(key: string): boolean {
  return (GLOBAL_STORAGE_KEYS as readonly string[]).includes(key);
}

export function isLegacyStorageKey(key: string): boolean {
  return (
    key.startsWith('cup_state_') ||
    key.startsWith('player_league_stats') ||
    key.startsWith('cm_cup_')
  );
}

export function isManagedStorageKey(key: string): boolean {
  return (
    isGlobalStorageKey(key) ||
    isLegacyStorageKey(key) ||
    key.startsWith('cm_')
  );
}

/**
 * Extrae <seed> de claves `cm_<seed>_<baseKey>`.
 * Las claves globales y legacy se excluyen antes de aplicar el patrón.
 */
export function extractSaveSeedFromKey(key: string): string | null {
  if (!key || isGlobalStorageKey(key) || isLegacyStorageKey(key)) {
    return null;
  }
  const match = /^cm_([A-Za-z0-9-]+)_(.+)$/.exec(key);
  if (!match) {
    return null;
  }
  const seed = match[1];
  return isValidGameSeed(seed) ? seed : null;
}

export function partitionIdForKey(key: string): string {
  if (isGlobalStorageKey(key)) {
    return 'global';
  }
  if (isLegacyStorageKey(key)) {
    return 'legacy';
  }
  const seed = extractSaveSeedFromKey(key);
  if (seed) {
    return `saves/cm_${seed}`;
  }
  if (key.startsWith('cm_')) {
    return 'global';
  }
  return 'legacy';
}

export function partitionFilePath(partitionId: string): string {
  if (partitionId === 'global') return 'global.json';
  if (partitionId === 'legacy') return 'legacy.json';
  if (partitionId === 'meta') return 'meta.json';
  return `${partitionId}.json`;
}

export interface PartitionDocument {
  schemaVersion: number;
  partition: string;
  seq: number;
  checksum: string;
  entries: Record<string, string>;
}

export function buildPartitionDocument(
  partition: string,
  seq: number,
  entries: Record<string, string>
): PartitionDocument {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    partition,
    seq,
    checksum: checksumEntries(entries),
    entries: { ...entries }
  };
}

export function parseAndValidatePartitionDocument(
  raw: string,
  expectedPartition: string
): PartitionDocument {
  const parsed = JSON.parse(raw) as Partial<PartitionDocument>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`Documento de partición inválido (${expectedPartition})`);
  }
  if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    throw new Error(`schemaVersion inesperado en ${expectedPartition}: ${String(parsed.schemaVersion)}`);
  }
  if (parsed.partition !== expectedPartition) {
    throw new Error(`partition mismatch: esperado ${expectedPartition}, recibido ${String(parsed.partition)}`);
  }
  if (typeof parsed.seq !== 'number' || !Number.isFinite(parsed.seq)) {
    throw new Error(`seq inválido en ${expectedPartition}`);
  }
  if (!parsed.entries || typeof parsed.entries !== 'object' || Array.isArray(parsed.entries)) {
    throw new Error(`entries inválido en ${expectedPartition}`);
  }
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed.entries)) {
    if (typeof value !== 'string') {
      throw new Error(`Valor no-string en ${expectedPartition} clave ${key}`);
    }
    entries[key] = value;
  }
  const expectedChecksum = checksumEntries(entries);
  if (parsed.checksum !== expectedChecksum) {
    throw new Error(`checksum inválido en ${expectedPartition}`);
  }
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    partition: expectedPartition,
    seq: parsed.seq,
    checksum: expectedChecksum,
    entries
  };
}

export interface StorageMetaDocument {
  schemaVersion: number;
  migratedFromLocalStorage: boolean;
  migratedAt: number;
  sourceKeyCount: number;
  sourceChecksum: string;
}

export function isMigrationComplete(meta: Partial<StorageMetaDocument> | null | undefined): boolean {
  return Boolean(
    meta &&
    meta.migratedFromLocalStorage === true &&
    typeof meta.schemaVersion === 'number' &&
    meta.schemaVersion >= 1
  );
}
