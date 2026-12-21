/**
 * StorageAdapter — contrato síncrono de lectura/escritura con flush asíncrono.
 * Las firmas públicas de saveManager permanecen síncronas; el backend Android
 * hidrata memoria en init() y persiste mediante cola recuperable.
 */

export type StorageAdapterKind = 'web-localstorage' | 'capacitor-filesystem';

export interface StorageWriteError {
  message: string;
  partition?: string;
  timestamp: number;
  cause?: unknown;
}

export type StorageWriteErrorListener = (error: StorageWriteError) => void;

export interface StorageAdapter {
  readonly kind: StorageAdapterKind;
  init(): Promise<void>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): string[];
  flush(): Promise<void>;
  hasPendingWrites(): boolean;
  onWriteError(listener: StorageWriteErrorListener): () => void;
  getLastError(): StorageWriteError | null;
  clearLastError(): void;
}

export function isStorageAvailable(adapter: StorageAdapter): boolean {
  if (adapter.kind === 'web-localstorage') {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch (err) {
      console.error('[StorageAdapter] No se pudo comprobar localStorage:', err);
      return false;
    }
  }
  return true;
}
