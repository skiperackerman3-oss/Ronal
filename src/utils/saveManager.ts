/**
 * Centralized Save Game & Storage Key Manager
 * Ensures that economy, squad, facilities, and game state changes do NOT leak
 * across different game saves or sessions by isolating keys by active game seed.
 */

import { isStorageAvailable } from '../platform/storageAdapter';
import { flushStorageNow, getStorageAdapter } from '../platform/storageFactory';

let inMemoryActiveSeed: string | null = null;
const beforeSeedChangeHooks = new Set<() => void>();
const beforeWipeHooks = new Set<(seed: string | null) => void>();

export function registerBeforeSeedChangeHook(hook: () => void): () => void {
  beforeSeedChangeHooks.add(hook);
  return () => {
    beforeSeedChangeHooks.delete(hook);
  };
}

export function registerBeforeWipeHook(hook: (seed: string | null) => void): () => void {
  beforeWipeHooks.add(hook);
  return () => {
    beforeWipeHooks.delete(hook);
  };
}

function runBeforeSeedChangeHooks(): void {
  for (const hook of beforeSeedChangeHooks) {
    try {
      hook();
    } catch (err) {
      console.error('[saveManager] beforeSeedChangeHook falló:', err);
    }
  }
}

function runBeforeWipeHooks(seed: string | null): void {
  for (const hook of beforeWipeHooks) {
    try {
      hook(seed);
    } catch (err) {
      console.error('[saveManager] beforeWipeHook falló:', err);
    }
  }
}

function hasPersistentStorage(): boolean {
  try {
    return isStorageAvailable(getStorageAdapter());
  } catch (err) {
    console.error('[saveManager] Error comprobando disponibilidad de almacenamiento:', err);
    return false;
  }
}

function requestCriticalFlush(): void {
  void flushStorageNow().catch(err => {
    console.error('[saveManager] Flush crítico falló:', err);
  });
}

export function setActiveGameSeed(seed: string | null): void {
  const nextSeed = seed && seed.trim().length > 0 ? seed.trim() : null;
  if (nextSeed !== inMemoryActiveSeed) {
    runBeforeSeedChangeHooks();
  }
  inMemoryActiveSeed = nextSeed;
  clearStorageCache();
}

export function getGlobalStorageItem(key: string): string | null {
  if (!hasPersistentStorage()) {
    return null;
  }
  try {
    return getStorageAdapter().getItem(key);
  } catch (err) {
    console.error(`[saveManager] Error reading global key "${key}":`, err);
    return null;
  }
}

export function setGlobalStorageItem(key: string, value: string): void {
  if (!hasPersistentStorage()) {
    return;
  }
  try {
    getStorageAdapter().setItem(key, value);
  } catch (err) {
    console.error(`[saveManager] Failed to persist global key "${key}":`, err);
    throw err;
  }
}

export function removeRawStorageKey(key: string): void {
  if (!hasPersistentStorage()) {
    storageCache.delete(key);
    return;
  }
  try {
    getStorageAdapter().removeItem(key);
    storageCache.delete(key);
  } catch (err) {
    console.error(`[saveManager] Failed to remove raw key "${key}":`, err);
    throw err;
  }
}

export function hasActiveGame(): boolean {
  if (inMemoryActiveSeed && inMemoryActiveSeed !== 'default_save') {
    return true;
  }
  if (!hasPersistentStorage()) {
    return false;
  }
  try {
    const saved = getStorageAdapter().getItem('cm_game_seed');
    const savedClub = getStorageAdapter().getItem('cm_saved_club');
    return Boolean(saved && saved.trim().length > 0 && saved !== 'default_save' && savedClub);
  } catch (err) {
    console.error('[saveManager] Error checking active game state:', err);
    return false;
  }
}

export function getActiveGameSeed(): string {
  if (inMemoryActiveSeed && inMemoryActiveSeed.trim().length > 0) {
    return inMemoryActiveSeed.trim();
  }
  if (!hasPersistentStorage()) {
    return '';
  }
  try {
    const saved = getStorageAdapter().getItem('cm_game_seed');
    if (saved && saved.trim().length > 0) {
      return saved.trim();
    }
  } catch (err) {
    console.error('[saveManager] Error reading active game seed:', err);
  }
  return '';
}

export function getSaveStorageKey(baseKey: string): string {
  const seed = getActiveGameSeed() || 'default_save';
  return `cm_${seed}_${baseKey}`;
}

const storageCache = new Map<string, string | null>();

export function clearStorageCache(): void {
  storageCache.clear();
}

export function getItemForCurrentSave(baseKey: string): string | null {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return null;
  }
  const key = getSaveStorageKey(baseKey);
  if (storageCache.has(key)) {
    return storageCache.get(key) ?? null;
  }
  if (!hasPersistentStorage()) {
    return null;
  }
  try {
    const value = getStorageAdapter().getItem(key);
    storageCache.set(key, value);
    return value;
  } catch (err) {
    console.error(`[saveManager] Error reading "${key}" from storage:`, err);
    return null;
  }
}

/**
 * Frees up local storage by removing duplicate transient caches without deleting existing game saves.
 */
export function purgeObsoleteStorageKeys(): void {
  const currentSeed = getActiveGameSeed();
  if (!currentSeed || currentSeed === 'default_save') return;
  const currentPrefix = `cm_${currentSeed}_`;

  if (!hasPersistentStorage()) {
    for (const key of Array.from(storageCache.keys())) {
      if (
        key.startsWith(`${currentPrefix}transient_`) ||
        key.startsWith(`${currentPrefix}temp_`)
      ) {
        storageCache.delete(key);
      }
    }
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (const key of getStorageAdapter().keys()) {
      // Only purge non-essential transient cache entries of the CURRENT seed if needed
      if (
        key.startsWith(`${currentPrefix}transient_`) ||
        key.startsWith(`${currentPrefix}temp_`)
      ) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach(k => {
      try {
        getStorageAdapter().removeItem(k);
        storageCache.delete(k);
      } catch (removeErr) {
        console.error(`[saveManager] Error removing obsolete key "${k}":`, removeErr);
      }
    });
  } catch (err) {
    console.error('[saveManager] Error purging obsolete storage keys:', err);
  }
}

export function setItemForSave(seed: string, baseKey: string, value: string): void {
  const normalizedSeed = (seed || '').trim();
  if (!normalizedSeed || normalizedSeed === 'default_save') {
    return;
  }
  const key = `cm_${normalizedSeed}_${baseKey}`;
  if (!hasPersistentStorage()) {
    storageCache.set(key, value);
    return;
  }
  try {
    getStorageAdapter().setItem(key, value);
    storageCache.set(key, value);
  } catch (err) {
    console.error(`[saveManager] Failed to persist "${key}":`, err);
    throw err;
  }
}

export function setItemForCurrentSave(baseKey: string, value: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
  const key = getSaveStorageKey(baseKey);
  if (!hasPersistentStorage()) {
    storageCache.set(key, value);
    return;
  }
  try {
    getStorageAdapter().setItem(key, value);
    // Update cache ONLY after storage setItem succeeds
    storageCache.set(key, value);
  } catch (err: any) {
    // Check if quota was exceeded
    const isQuotaError =
      err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014 ||
        (typeof err.message === 'string' && err.message.toLowerCase().includes('quota')));

    if (isQuotaError) {
      purgeObsoleteStorageKeys();
      try {
        getStorageAdapter().setItem(key, value);
        storageCache.set(key, value);
        return;
      } catch (retryErr) {
        console.error(`[saveManager] Failed to persist "${key}" after quota purge:`, retryErr);
        throw retryErr;
      }
    }

    console.error(`[saveManager] Failed to persist "${key}" to storage:`, err);
    throw err;
  }
}

export function removeItemForCurrentSave(baseKey: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
  const key = getSaveStorageKey(baseKey);
  if (!hasPersistentStorage()) {
    storageCache.delete(key);
    return;
  }
  try {
    getStorageAdapter().removeItem(key);
    storageCache.delete(key);
  } catch (err) {
    console.error(`[saveManager] Failed to remove "${key}" from storage:`, err);
    throw err;
  }
}

export function wipeGameSave(seed: string): void {
  const normalizedSeed = (seed || '').trim();
  if (!normalizedSeed) return;

  runBeforeWipeHooks(normalizedSeed);

  const prefix = `cm_${normalizedSeed}_`;
  for (const key of Array.from(storageCache.keys())) {
    if (key.startsWith(prefix)) {
      storageCache.delete(key);
    }
  }

  if (!hasPersistentStorage()) {
    requestCriticalFlush();
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (const key of getStorageAdapter().keys()) {
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => getStorageAdapter().removeItem(k));
  } catch (err) {
    console.error(`[saveManager] Error wiping game save "${normalizedSeed}":`, err);
    throw err;
  }

  requestCriticalFlush();
}

export function wipeAllGameSaves(): void {
  runBeforeWipeHooks(null);
  inMemoryActiveSeed = null;
  storageCache.clear();

  if (!hasPersistentStorage()) {
    requestCriticalFlush();
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (const key of getStorageAdapter().keys()) {
      if (
        key &&
        (key.startsWith('cm_') ||
          key.startsWith('cup_state_') ||
          key.startsWith('player_league_stats') ||
          key.startsWith('cm_cup_'))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => getStorageAdapter().removeItem(k));
    getStorageAdapter().removeItem('cm_game_seed');
    getStorageAdapter().removeItem('cm_saved_club');
    getStorageAdapter().removeItem('cm_season_year');
    getStorageAdapter().removeItem('cm_tournament_type');
  } catch (err) {
    console.error('[saveManager] Error wiping all game saves:', err);
    throw err;
  }

  requestCriticalFlush();
}
