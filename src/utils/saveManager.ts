/**
 * Centralized Save Game & Storage Key Manager
 * Ensures that economy, squad, facilities, and game state changes do NOT leak
 * across different game saves or sessions by isolating keys by active game seed.
 */

let inMemoryActiveSeed: string | null = null;

function hasLocalStorage(): boolean {
  return typeof localStorage !== 'undefined' && localStorage !== null;
}

export function setActiveGameSeed(seed: string | null): void {
  inMemoryActiveSeed = seed && seed.trim().length > 0 ? seed.trim() : null;
  clearStorageCache();
}

export function hasActiveGame(): boolean {
  if (inMemoryActiveSeed && inMemoryActiveSeed !== 'default_save') {
    return true;
  }
  if (!hasLocalStorage()) {
    return false;
  }
  try {
    const saved = localStorage.getItem('cm_game_seed');
    const savedClub = localStorage.getItem('cm_saved_club');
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
  if (!hasLocalStorage()) {
    return '';
  }
  try {
    const saved = localStorage.getItem('cm_game_seed');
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
  if (!hasLocalStorage()) {
    return null;
  }
  try {
    const value = localStorage.getItem(key);
    storageCache.set(key, value);
    return value;
  } catch (err) {
    console.error(`[saveManager] Error reading "${key}" from localStorage:`, err);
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

  if (!hasLocalStorage()) {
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

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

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
        localStorage.removeItem(k);
        storageCache.delete(k);
      } catch (removeErr) {
        console.error(`[saveManager] Error removing obsolete key "${k}":`, removeErr);
      }
    });
  } catch (err) {
    console.error('[saveManager] Error purging obsolete storage keys:', err);
  }
}

export function setItemForCurrentSave(baseKey: string, value: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
  const key = getSaveStorageKey(baseKey);
  if (!hasLocalStorage()) {
    storageCache.set(key, value);
    return;
  }
  try {
    localStorage.setItem(key, value);
    // Update cache ONLY after localStorage.setItem succeeds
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
        localStorage.setItem(key, value);
        storageCache.set(key, value);
        return;
      } catch (retryErr) {
        console.error(`[saveManager] Failed to persist "${key}" after quota purge:`, retryErr);
        throw retryErr;
      }
    }

    console.error(`[saveManager] Failed to persist "${key}" to localStorage:`, err);
    throw err;
  }
}

export function removeItemForCurrentSave(baseKey: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
  const key = getSaveStorageKey(baseKey);
  if (!hasLocalStorage()) {
    storageCache.delete(key);
    return;
  }
  try {
    localStorage.removeItem(key);
    storageCache.delete(key);
  } catch (err) {
    console.error(`[saveManager] Failed to remove "${key}" from localStorage:`, err);
    throw err;
  }
}

export function wipeGameSave(seed: string): void {
  const normalizedSeed = (seed || '').trim();
  if (!normalizedSeed) return;

  const prefix = `cm_${normalizedSeed}_`;
  for (const key of Array.from(storageCache.keys())) {
    if (key.startsWith(prefix)) {
      storageCache.delete(key);
    }
  }

  if (!hasLocalStorage()) {
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch (err) {
    console.error(`[saveManager] Error wiping game save "${normalizedSeed}":`, err);
    throw err;
  }
}

export function wipeAllGameSaves(): void {
  inMemoryActiveSeed = null;
  storageCache.clear();

  if (!hasLocalStorage()) {
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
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
    keysToRemove.forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('cm_game_seed');
    localStorage.removeItem('cm_saved_club');
    localStorage.removeItem('cm_season_year');
    localStorage.removeItem('cm_tournament_type');
  } catch (err) {
    console.error('[saveManager] Error wiping all game saves:', err);
    throw err;
  }
}
