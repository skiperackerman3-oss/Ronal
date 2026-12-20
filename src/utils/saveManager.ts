/**
 * Centralized Save Game & Storage Key Manager
 * Ensures that economy, squad, facilities, and game state changes do NOT leak
 * across different game saves or sessions by isolating keys by active game seed.
 */

let inMemoryActiveSeed: string | null = null;

export function setActiveGameSeed(seed: string | null): void {
  inMemoryActiveSeed = seed && seed.trim().length > 0 ? seed.trim() : null;
  clearStorageCache();
}

export function hasActiveGame(): boolean {
  if (inMemoryActiveSeed && inMemoryActiveSeed !== 'default_save') {
    return true;
  }
  try {
    const saved = localStorage.getItem('cm_game_seed');
    const savedClub = localStorage.getItem('cm_saved_club');
    return Boolean(saved && saved.trim().length > 0 && saved !== 'default_save' && savedClub);
  } catch {
    return false;
  }
}

export function getActiveGameSeed(): string {
  if (inMemoryActiveSeed && inMemoryActiveSeed.trim().length > 0) {
    return inMemoryActiveSeed.trim();
  }
  try {
    const saved = localStorage.getItem('cm_game_seed');
    if (saved && saved.trim().length > 0) {
      return saved.trim();
    }
  } catch {}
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
  try {
    const value = localStorage.getItem(key);
    storageCache.set(key, value);
    return value;
  } catch {
    return null;
  }
}

/**
 * Frees up local storage by removing duplicate transient caches without deleting existing game saves.
 */
export function purgeObsoleteStorageKeys(): void {
  try {
    const currentSeed = getActiveGameSeed();
    if (!currentSeed || currentSeed === 'default_save') return;
    const currentPrefix = `cm_${currentSeed}_`;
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
      } catch {}
    });
  } catch {}
}

export function setItemForCurrentSave(baseKey: string, value: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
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
      purgeObsoleteStorageKeys();
      try {
        localStorage.setItem(key, value);
      } catch (retryErr) {
        // Fail gracefully
      }
    }
  }
}

export function removeItemForCurrentSave(baseKey: string): void {
  const seed = getActiveGameSeed();
  if (!seed || seed === 'default_save') {
    return;
  }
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
