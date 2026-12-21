import { Capacitor } from '@capacitor/core';
import type { StorageAdapter } from './storageAdapter';
import { WebLocalStorageAdapter } from './webLocalStorageAdapter';

let activeAdapter: StorageAdapter = new WebLocalStorageAdapter();
const beforeFlushHooks = new Set<() => void>();

export function registerBeforeFlushHook(hook: () => void): () => void {
  beforeFlushHooks.add(hook);
  return () => {
    beforeFlushHooks.delete(hook);
  };
}

export function isAndroidNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch (err) {
    console.error('[storageFactory] No se pudo detectar la plataforma Capacitor:', err);
    return false;
  }
}

export async function createStorageAdapter(): Promise<StorageAdapter> {
  if (isAndroidNativePlatform()) {
    const { CapacitorFilesystemAdapter } = await import('./capacitorFilesystemAdapter');
    return new CapacitorFilesystemAdapter();
  }
  return new WebLocalStorageAdapter();
}

export function getStorageAdapter(): StorageAdapter {
  return activeAdapter;
}

export function setStorageAdapter(adapter: StorageAdapter): void {
  activeAdapter = adapter;
}

export function resetStorageAdapterForTests(): void {
  activeAdapter = new WebLocalStorageAdapter();
}

export async function flushStorageNow(): Promise<void> {
  for (const hook of beforeFlushHooks) {
    try {
      hook();
    } catch (err) {
      console.error('[storageFactory] beforeFlushHook falló:', err);
    }
  }
  try {
    await getStorageAdapter().flush();
  } catch (err) {
    console.error('[storageFactory] flushStorageNow falló:', err);
    throw err;
  }
}
