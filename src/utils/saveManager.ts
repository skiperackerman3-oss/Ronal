/**
 * Centralized Save Game & Storage Key Manager
 * Ensures that economy, squad, facilities, and game state changes do NOT leak
 * across different game saves or sessions by isolating keys by active game seed.
 */

export function getActiveGameSeed(): string {
  try {
    const saved = localStorage.getItem('cm_game_seed');
    if (saved && saved.trim().length > 0) {
      return saved.trim();
    }
  } catch {}
  return 'default_save';
}

export function getSaveStorageKey(baseKey: string): string {
  const seed = getActiveGameSeed();
  return `cm_${seed}_${baseKey}`;
}

const storageCache = new Map<string, string | null>();

export function clearStorageCache(): void {
  storageCache.clear();
}

export function getItemForCurrentSave(baseKey: string): string | null {
  const key = getSaveStorageKey(baseKey);
  if (storageCache.has(key)) {
    return storageCache.get(key) ?? null;
  }
  try {
    const value = localStorage.getItem(key);
    storageCache.set(key, value);
    return value;
  } catch {
    return null;
  }
}

/**
 * Frees up local storage by removing obsolete duplicate keys, orphaned saves,
 * and large non-essential transient caches.
 */
export function purgeObsoleteStorageKeys(): void {
  try {
    const currentSeed = getActiveGameSeed();
    const currentPrefix = `cm_${currentSeed}_`;
    const keysToRemove: string[] = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

      // 1. Remove keys from older seeds to avoid filling up the 5MB browser quota
      if (
        key.startsWith('cm_') &&
        !key.startsWith(currentPrefix) &&
        key !== 'cm_game_seed' &&
        key !== 'cm_saved_club' &&
        key !== 'cm_season_year' &&
        key !== 'cm_tournament_type'
      ) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach(k => {
      try {
        localStorage.removeItem(k);
        storageCache.delete(k);
      } catch {}
    });
  } catch {}
}

export function setItemForCurrentSave(baseKey: string, value: string): void {
  const key = getSaveStorageKey(baseKey);
  storageCache.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch (err: any) {
    // Check if quota was exceeded
    const isQuotaError =
      err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014 ||
        (err.message && err.message.includes('quota')));

    if (isQuotaError) {
      // Proactively purge obsolete keys from older games and duplicate cup states
      purgeObsoleteStorageKeys();
      try {
        localStorage.setItem(key, value);
      } catch (retryErr) {
        // If still exceeding, fail silently to prevent application crashes
      }
    }
  }
}

export function removeItemForCurrentSave(baseKey: string): void {
  try {
    const key = getSaveStorageKey(baseKey);
    storageCache.delete(key);
    localStorage.removeItem(key);
  } catch {}
}

export function wipeGameSave(seed: string): void {
  try {
    const prefix = `cm_${seed}_`;
    for (const key of Array.from(storageCache.keys())) {
      if (key.startsWith(prefix) || key.includes(seed)) {
        storageCache.delete(key);
      }
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(prefix) || key.includes(seed))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {}
}

export function wipeAllGameSaves(): void {
  try {
    storageCache.clear();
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
  } catch {}
}
