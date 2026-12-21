import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  createStorageAdapter,
  flushStorageNow,
  getStorageAdapter,
  setStorageAdapter
} from './storageFactory';

let bootstrapPromise: Promise<void> | null = null;
let lifecycleRegistered = false;

function requestFlush(reason: string): void {
  void flushStorageNow().catch(err => {
    console.error(`[bootstrapStorage] Flush en ${reason} falló:`, err);
  });
}

function registerLifecycleFlushListeners(): void {
  if (lifecycleRegistered) {
    return;
  }
  lifecycleRegistered = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      requestFlush('pagehide');
    });
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        requestFlush('visibilitychange');
      }
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pause', () => {
      requestFlush('pause');
    });
  }

  try {
    if (Capacitor.isNativePlatform()) {
      void App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          requestFlush('appStateChange');
        }
      });
      void App.addListener('pause', () => {
        requestFlush('pause');
      });
    }
  } catch (err) {
    console.error('[bootstrapStorage] No se pudieron registrar listeners nativos de ciclo de vida:', err);
  }
}

export async function bootstrapStorage(): Promise<void> {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    const adapter = await createStorageAdapter();
    setStorageAdapter(adapter);
    await adapter.init();
    registerLifecycleFlushListeners();
  })();

  try {
    await bootstrapPromise;
  } catch (err) {
    bootstrapPromise = null;
    console.error('[bootstrapStorage] Falló la hidratación de almacenamiento:', err);
    throw err;
  }
}

export function getBootstrappedAdapter() {
  return getStorageAdapter();
}

export { flushStorageNow };
