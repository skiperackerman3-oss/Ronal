import type {
  StorageAdapter,
  StorageAdapterKind,
  StorageWriteError,
  StorageWriteErrorListener
} from './storageAdapter';

function getLocalStorageOrNull(): Storage | null {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) {
      return null;
    }
    return localStorage;
  } catch (err) {
    console.error('[WebLocalStorageAdapter] localStorage no disponible:', err);
    return null;
  }
}

/**
 * Backend Web: escrituras síncronas inmediatas sobre localStorage.
 * Compatible con mocks de globalThis.localStorage en Node/npm test.
 * El storageCache de saveManager se actualiza solo después de un setItem exitoso.
 */
export class WebLocalStorageAdapter implements StorageAdapter {
  readonly kind: StorageAdapterKind = 'web-localstorage';

  private lastError: StorageWriteError | null = null;
  private readonly listeners = new Set<StorageWriteErrorListener>();

  async init(): Promise<void> {
    // Web/Node: localStorage ya es la fuente de verdad; no hay hidratación asíncrona.
  }

  getItem(key: string): string | null {
    const storage = getLocalStorageOrNull();
    if (!storage) {
      return null;
    }
    try {
      return storage.getItem(key);
    } catch (err) {
      this.recordError(`Error leyendo "${key}" desde localStorage`, err);
      console.error(`[WebLocalStorageAdapter] Error leyendo "${key}" desde localStorage:`, err);
      throw err;
    }
  }

  setItem(key: string, value: string): void {
    const storage = getLocalStorageOrNull();
    if (!storage) {
      const err = new Error('localStorage no está disponible');
      this.recordError(err.message, err);
      throw err;
    }
    try {
      storage.setItem(key, value);
    } catch (err) {
      this.recordError(`Error escribiendo "${key}" en localStorage`, err, key);
      console.error(`[WebLocalStorageAdapter] Error escribiendo "${key}" en localStorage:`, err);
      throw err;
    }
  }

  removeItem(key: string): void {
    const storage = getLocalStorageOrNull();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(key);
    } catch (err) {
      this.recordError(`Error eliminando "${key}" de localStorage`, err, key);
      console.error(`[WebLocalStorageAdapter] Error eliminando "${key}" de localStorage:`, err);
      throw err;
    }
  }

  keys(): string[] {
    const storage = getLocalStorageOrNull();
    if (!storage) {
      return [];
    }
    try {
      const result: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key) {
          result.push(key);
        }
      }
      return result;
    } catch (err) {
      this.recordError('Error enumerando claves de localStorage', err);
      console.error('[WebLocalStorageAdapter] Error enumerando claves de localStorage:', err);
      throw err;
    }
  }

  async flush(): Promise<void> {
    // Escrituras Web ya son síncronas.
  }

  hasPendingWrites(): boolean {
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
        console.error('[WebLocalStorageAdapter] Listener de error de escritura falló:', listenerErr);
      }
    }
  }
}
