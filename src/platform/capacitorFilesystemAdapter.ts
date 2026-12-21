import type {
  StorageAdapter,
  StorageAdapterKind,
  StorageWriteError,
  StorageWriteErrorListener
} from './storageAdapter';
import {
  buildPartitionDocument,
  isValidGameSeed,
  parseAndValidatePartitionDocument,
  partitionFilePath,
  partitionIdForKey,
  type StorageMetaDocument
} from './storageChecksum';
import {
  createCapacitorStorageFilesystem,
  type StorageFilesystem
} from './storageFilesystem';
import { migrateFromLocalStorageIfNeeded } from './storageMigration';

interface PartitionState {
  id: string;
  entries: Record<string, string>;
  seq: number;
  dirtySeq: number;
  flushedSeq: number;
}

const BACKOFF_MS = [25, 50, 100, 200];
const MAX_FLUSH_ATTEMPTS = BACKOFF_MS.length + 1;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parentDir(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
}

export class CapacitorFilesystemAdapter implements StorageAdapter {
  readonly kind: StorageAdapterKind = 'capacitor-filesystem';

  private fs: StorageFilesystem | null;
  private readonly partitions = new Map<string, PartitionState>();
  private memory = new Map<string, string>();
  private initialized = false;
  private lastError: StorageWriteError | null = null;
  private readonly listeners = new Set<StorageWriteErrorListener>();
  private flushChain: Promise<void> = Promise.resolve();
  private commitOrderLog: string[] = [];
  private interruptAfterTmpWrite = false;
  private failWrites = false;

  constructor(fs?: StorageFilesystem) {
    this.fs = fs ?? null;
  }

  /** Solo pruebas: simula corte a mitad de commit tras escribir P.tmp. */
  setInterruptAfterTmpWrite(enabled: boolean): void {
    this.interruptAfterTmpWrite = enabled;
  }

  /** Solo pruebas: fuerza fallo de escritura sin descartar la cola. */
  setFailWrites(enabled: boolean): void {
    this.failWrites = enabled;
  }

  getCommitOrderLog(): string[] {
    return [...this.commitOrderLog];
  }

  clearCommitOrderLog(): void {
    this.commitOrderLog = [];
  }

  async init(): Promise<void> {
    if (!this.fs) {
      this.fs = await createCapacitorStorageFilesystem();
    }
    const fs = this.fs;

    await fs.mkdir('saves');
    await this.deleteOrphanTmpFiles();
    await this.recoverAndHydrate();

    await migrateFromLocalStorageIfNeeded({
      readMeta: () => this.readMeta(),
      writeMeta: meta => this.writeMeta(meta),
      replaceAllEntries: async entries => {
        this.memory = new Map(Object.entries(entries));
        this.rebuildPartitionsFromMemory();
        for (const partition of this.partitions.values()) {
          partition.dirtySeq += 1;
        }
      },
      readAllEntries: () => this.readAllEntriesObject(),
      flush: () => this.flush()
    });

    this.initialized = true;
  }

  getItem(key: string): string | null {
    if (!this.memory.has(key)) {
      return null;
    }
    return this.memory.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.memory.set(key, value);
    const partition = this.ensurePartition(partitionIdForKey(key));
    partition.entries[key] = value;
    partition.dirtySeq += 1;
  }

  removeItem(key: string): void {
    this.memory.delete(key);
    const partitionId = partitionIdForKey(key);
    const partition = this.partitions.get(partitionId);
    if (partition && Object.prototype.hasOwnProperty.call(partition.entries, key)) {
      delete partition.entries[key];
      partition.dirtySeq += 1;
    } else if (this.initialized) {
      const ensured = this.ensurePartition(partitionId);
      if (Object.prototype.hasOwnProperty.call(ensured.entries, key)) {
        delete ensured.entries[key];
      }
      ensured.dirtySeq += 1;
    }
  }

  keys(): string[] {
    return Array.from(this.memory.keys());
  }

  async flush(): Promise<void> {
    const run = this.flushChain.then(() => this.flushInternal());
    this.flushChain = run.then(
      () => undefined,
      err => {
        console.error('[CapacitorFilesystemAdapter] flush encadenado falló:', err);
      }
    );
    return run;
  }

  hasPendingWrites(): boolean {
    for (const partition of this.partitions.values()) {
      if (partition.dirtySeq > partition.flushedSeq) {
        return true;
      }
    }
    return false;
  }

  onWriteError(listener: StorageWriteErrorListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getLastError(): StorageWriteError | null {
    return this.lastError;
  }

  clearLastError(): void {
    this.lastError = null;
  }

  async readMeta(): Promise<StorageMetaDocument | null> {
    const fs = this.requireFs();
    const raw = await fs.readFile('meta.json');
    if (raw === null) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as StorageMetaDocument;
      return parsed;
    } catch (err) {
      this.recordError('meta.json no se pudo parsear', err, 'meta');
      console.error('[CapacitorFilesystemAdapter] meta.json corrupto:', err);
      return null;
    }
  }

  private async writeMeta(meta: StorageMetaDocument): Promise<void> {
    const fs = this.requireFs();
    const payload = JSON.stringify(meta);
    const tmp = 'meta.json.tmp';
    await fs.writeFile(tmp, payload);
    const readBack = await fs.readFile(tmp);
    if (readBack !== payload) {
      throw new Error('Verificación de meta.json.tmp falló');
    }
    if (await fs.exists('meta.json')) {
      const current = await fs.readFile('meta.json');
      if (current !== null) {
        await fs.writeFile('meta.json.bak', current);
      }
    }
    if (await fs.exists('meta.json')) {
      await fs.deleteFile('meta.json');
    }
    await fs.rename(tmp, 'meta.json');
  }

  private requireFs(): StorageFilesystem {
    if (!this.fs) {
      throw new Error('Filesystem no inicializado');
    }
    return this.fs;
  }

  private ensurePartition(id: string): PartitionState {
    let partition = this.partitions.get(id);
    if (!partition) {
      partition = {
        id,
        entries: {},
        seq: 0,
        dirtySeq: 0,
        flushedSeq: 0
      };
      this.partitions.set(id, partition);
    }
    return partition;
  }

  private rebuildPartitionsFromMemory(): void {
    this.partitions.clear();
    for (const [key, value] of this.memory.entries()) {
      const partition = this.ensurePartition(partitionIdForKey(key));
      partition.entries[key] = value;
    }
  }

  private readAllEntriesObject(): Record<string, string> {
    const entries: Record<string, string> = {};
    for (const [key, value] of this.memory.entries()) {
      entries[key] = value;
    }
    return entries;
  }

  private orderedDirtyPartitions(): PartitionState[] {
    const dirty = Array.from(this.partitions.values()).filter(p => p.dirtySeq > p.flushedSeq);
    const saves = dirty
      .filter(p => p.id.startsWith('saves/'))
      .sort((a, b) => a.id.localeCompare(b.id));
    const legacy = dirty.filter(p => p.id === 'legacy');
    const global = dirty.filter(p => p.id === 'global');
    const rest = dirty.filter(p => !p.id.startsWith('saves/') && p.id !== 'legacy' && p.id !== 'global');
    return [...saves, ...legacy, ...rest, ...global];
  }

  private async flushInternal(): Promise<void> {
    let progressed = true;
    while (progressed) {
      progressed = false;
      const dirty = this.orderedDirtyPartitions();
      if (dirty.length === 0) {
        return;
      }
      for (const partition of dirty) {
        await this.commitPartitionWithRetry(partition);
        progressed = true;
      }
    }
  }

  private async commitPartitionWithRetry(partition: PartitionState): Promise<void> {
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < MAX_FLUSH_ATTEMPTS; attempt++) {
      while (partition.dirtySeq > partition.flushedSeq) {
        const seqToFlush = partition.dirtySeq;
        try {
          if (this.failWrites) {
            throw new Error(`Fallo de escritura simulado en partición ${partition.id}`);
          }
          await this.commitPartitionAtomic(partition, seqToFlush);
          partition.flushedSeq = seqToFlush;
          lastErr = null;
        } catch (err) {
          lastErr = err;
          this.recordError(
            `Error persistiendo partición ${partition.id}: ${err instanceof Error ? err.message : String(err)}`,
            err,
            partition.id
          );
          console.error(`[CapacitorFilesystemAdapter] Error persistiendo ${partition.id}:`, err);
          if (attempt < BACKOFF_MS.length) {
            await sleep(BACKOFF_MS[attempt]);
          }
          break;
        }
      }
      if (partition.dirtySeq <= partition.flushedSeq) {
        return;
      }
    }
    if (lastErr) {
      throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
    }
  }

  private async commitPartitionAtomic(partition: PartitionState, dirtySeq: number): Promise<void> {
    const fs = this.requireFs();
    const path = partitionFilePath(partition.id);
    const tmpPath = `${path}.tmp`;
    const bakPath = `${path}.bak`;
    const dir = parentDir(path);
    if (dir) {
      await fs.mkdir(dir);
    }

    const nextSeq = partition.seq + 1;
    const document = buildPartitionDocument(partition.id, nextSeq, partition.entries);
    const payload = JSON.stringify(document);

    await fs.writeFile(tmpPath, payload);

    if (this.interruptAfterTmpWrite) {
      throw new Error(`Corte simulado a mitad de commit en ${partition.id}`);
    }

    const readBack = await fs.readFile(tmpPath);
    if (readBack === null) {
      throw new Error(`No se pudo releer ${tmpPath} tras escritura`);
    }
    parseAndValidatePartitionDocument(readBack, partition.id);

    if (await fs.exists(path)) {
      const current = await fs.readFile(path);
      if (current !== null) {
        try {
          parseAndValidatePartitionDocument(current, partition.id);
          await fs.writeFile(bakPath, current);
        } catch (err) {
          console.error(
            `[CapacitorFilesystemAdapter] ${path} actual no es válido; se conserva .bak previo si existe:`,
            err
          );
        }
      }
    }

    if (await fs.exists(path)) {
      await fs.deleteFile(path);
    }
    await fs.rename(tmpPath, path);

    const committed = await fs.readFile(path);
    if (committed === null) {
      throw new Error(`Commit incompleto: ${path} no existe tras rename`);
    }
    parseAndValidatePartitionDocument(committed, partition.id);

    partition.seq = nextSeq;
    this.commitOrderLog.push(partition.id);
    void dirtySeq;
  }

  private async deleteOrphanTmpFiles(): Promise<void> {
    const fs = this.requireFs();
    const rootFiles = await fs.readdir('');
    for (const name of rootFiles) {
      if (name.endsWith('.tmp')) {
        await fs.deleteFile(name);
      }
    }
    const saveFiles = await fs.readdir('saves');
    for (const name of saveFiles) {
      if (name.endsWith('.tmp')) {
        await fs.deleteFile(`saves/${name}`);
      }
    }
  }

  private async recoverAndHydrate(): Promise<void> {
    const fs = this.requireFs();
    this.memory.clear();
    this.partitions.clear();

    await this.recoverPartition('global');
    await this.recoverPartition('legacy');

    const saveFiles = await fs.readdir('saves');
    const partitionIds = new Set<string>();
    for (const name of saveFiles) {
      const match = /^cm_([A-Za-z0-9-]+)\.json(?:\.bak)?$/.exec(name);
      if (match && isValidGameSeed(match[1])) {
        partitionIds.add(`saves/cm_${match[1]}`);
      }
    }
    for (const partitionId of Array.from(partitionIds).sort()) {
      await this.recoverPartition(partitionId);
    }
  }

  private async recoverPartition(partitionId: string): Promise<void> {
    const fs = this.requireFs();
    const path = partitionFilePath(partitionId);
    const bakPath = `${path}.bak`;

    const primary = await this.tryReadPartition(path, partitionId);
    if (primary) {
      this.applyRecoveredPartition(partitionId, primary.seq, primary.entries);
      return;
    }

    const backup = await this.tryReadPartition(bakPath, partitionId);
    if (backup) {
      console.error(`[CapacitorFilesystemAdapter] Restaurando ${partitionId} desde ${bakPath}`);
      await fs.writeFile(path, JSON.stringify(buildPartitionDocument(partitionId, backup.seq, backup.entries)));
      this.applyRecoveredPartition(partitionId, backup.seq, backup.entries);
      this.recordError(`Partición ${partitionId} restaurada desde respaldo .bak`, null, partitionId);
      return;
    }

    const primaryExists = await fs.exists(path);
    const backupExists = await fs.exists(bakPath);
    if (primaryExists || backupExists) {
      const stamp = Date.now();
      if (primaryExists) {
        await fs.rename(path, `${path}.corrupt.${stamp}`);
      }
      if (backupExists) {
        await fs.rename(bakPath, `${bakPath}.corrupt.${stamp}`);
      }
      this.recordError(
        `Partición ${partitionId} irrecuperable; movida a cuarentena .corrupt.${stamp}`,
        null,
        partitionId
      );
      console.error(
        `[CapacitorFilesystemAdapter] Partición ${partitionId} enviada a cuarentena .corrupt.${stamp}`
      );
    }
  }

  private applyRecoveredPartition(
    partitionId: string,
    seq: number,
    entries: Record<string, string>
  ): void {
    const partition = this.ensurePartition(partitionId);
    partition.entries = { ...entries };
    partition.seq = seq;
    partition.dirtySeq = 0;
    partition.flushedSeq = 0;
    for (const [key, value] of Object.entries(entries)) {
      this.memory.set(key, value);
    }
  }

  private async tryReadPartition(
    path: string,
    partitionId: string
  ): Promise<{ seq: number; entries: Record<string, string> } | null> {
    const fs = this.requireFs();
    const raw = await fs.readFile(path);
    if (raw === null) {
      return null;
    }
    try {
      const doc = parseAndValidatePartitionDocument(raw, partitionId);
      return { seq: doc.seq, entries: doc.entries };
    } catch (err) {
      console.error(`[CapacitorFilesystemAdapter] Fallo de parseo/checksum en ${path}:`, err);
      return null;
    }
  }

  private recordError(message: string, cause: unknown, partition?: string): void {
    const error: StorageWriteError = {
      message,
      partition,
      timestamp: Date.now(),
      cause
    };
    this.lastError = error;
    for (const listener of this.listeners) {
      try {
        listener(error);
      } catch (listenerErr) {
        console.error('[CapacitorFilesystemAdapter] Listener de error de escritura falló:', listenerErr);
      }
    }
  }
}
