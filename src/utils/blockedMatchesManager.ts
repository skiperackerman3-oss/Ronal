/**
 * Centralized Blocked Matches Persistence Manager
 * Ensures that BLOCKED matches survive:
 * 1. JSON serialization
 * 2. Save game creation
 * 3. App reload / restart
 * 4. Schedule reconstruction in generateLeagueSchedule
 * 5. Matchday advance without inventing fictitious scores
 *
 * Isolated per active game save/seed using saveManager conventions.
 */

import { BlockedMatchRecord, ScheduledMatch, Player } from '../types';
import { getActiveGameSeed, getItemForCurrentSave, setItemForCurrentSave, removeItemForCurrentSave } from './saveManager';
import { clearScheduleCache } from './scheduleCache';
import { resolveCanonicalLineup, translateBlockedReason, LineupResolutionResult } from './matchLineupAdapter';
import { getCompleteClubRoster } from './players';

const STORAGE_KEY = 'blocked_matches';

let memoryCache: { seed: string | null; raw: string | null; parsed: Record<string, BlockedMatchRecord> } = {
  seed: null,
  raw: null,
  parsed: {}
};

/**
 * Resets the in-memory cache of blocked matches.
 */
export function clearBlockedMatchesCache(): void {
  memoryCache = { seed: null, raw: null, parsed: {} };
}

/**
 * Loads all persistent blocked match records for the current active save.
 */
export function getBlockedMatches(): Record<string, BlockedMatchRecord> {
  try {
    const activeSeed = getActiveGameSeed() || null;
    const raw = getItemForCurrentSave(STORAGE_KEY);
    if (!raw) {
      memoryCache = { seed: activeSeed, raw: null, parsed: {} };
      return {};
    }
    if (memoryCache.seed === activeSeed && memoryCache.raw === raw) {
      return memoryCache.parsed;
    }
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      memoryCache = { seed: activeSeed, raw, parsed: {} };
      return {};
    }
    memoryCache = { seed: activeSeed, raw, parsed };
    return parsed;
  } catch (err) {
    console.error('Error reading blocked matches from storage:', err);
    return {};
  }
}

/**
 * Persists a blocked match record for the current active save.
 */
export function saveBlockedMatch(record: BlockedMatchRecord): void {
  try {
    const current = getBlockedMatches();
    const updated = {
      ...current,
      [record.matchId]: {
        matchId: record.matchId,
        status: 'BLOCKED' as const,
        blockedReason: record.blockedReason,
        ...(record.blockedDetails ? { blockedDetails: record.blockedDetails } : {})
      }
    };
    const raw = JSON.stringify(updated);
    setItemForCurrentSave(STORAGE_KEY, raw);
    memoryCache = { seed: getActiveGameSeed() || null, raw, parsed: updated };
    clearScheduleCache();
  } catch (err) {
    console.error('Error saving blocked match:', err);
  }
}

/**
 * Persists a batch of blocked match records for the current active save.
 */
export function saveBlockedMatches(records: Record<string, BlockedMatchRecord>): void {
  try {
    const current = getBlockedMatches();
    const updated = { ...current, ...records };
    const raw = JSON.stringify(updated);
    setItemForCurrentSave(STORAGE_KEY, raw);
    memoryCache = { seed: getActiveGameSeed() || null, raw, parsed: updated };
    clearScheduleCache();
  } catch (err) {
    console.error('Error saving blocked matches batch:', err);
  }
}

/**
 * Removes a blocked match record (used only if a squad issue is safely resolved).
 */
export function removeBlockedMatch(matchId: string): void {
  try {
    const current = getBlockedMatches();
    if (!current[matchId]) return;
    const updated = { ...current };
    delete updated[matchId];
    const raw = JSON.stringify(updated);
    setItemForCurrentSave(STORAGE_KEY, raw);
    memoryCache = { seed: getActiveGameSeed() || null, raw, parsed: updated };
    clearScheduleCache();
  } catch (err) {
    console.error('Error removing blocked match:', err);
  }
}

/**
 * Clears all persistent blocked matches for the current active save.
 */
export function clearBlockedMatches(): void {
  try {
    removeItemForCurrentSave(STORAGE_KEY);
    memoryCache = { seed: null, raw: null, parsed: {} };
    clearScheduleCache();
  } catch (err) {
    console.error('Error clearing blocked matches:', err);
  }
}

export interface UnblockAttemptResult {
  unblocked: boolean;
  message: string;
  homeResolution: LineupResolutionResult;
  awayResolution: LineupResolutionResult;
}

/**
 * FASE 2.9: Acción explícita y segura de reintento para partidos en estado 'BLOCKED'.
 * 
 * Verifica rigurosamente la elegibilidad técnica de AMBOS clubes:
 * - Exactamente 11 jugadores reales elegibles (no lesionados ni sancionados).
 * - Exactamente 1 arquero (POR) presente.
 * - Sin ratings inválidos (< 35 o no finitos).
 * - Sin posiciones inválidas ni IDs de jugadores duplicados.
 * 
 * Reglas inviolables:
 * 1. Si ambas alineaciones son válidas ('RESOLVED'):
 *    - Elimina el registro del gestor de partidos bloqueados.
 *    - Limpia la caché del calendario para que vuelva a figurar como SCHEDULED.
 *    - NUNCA asigna ningún marcador administrativo ni inventa goles.
 * 2. Si alguna alineación sigue defectuosa:
 *    - Mantiene el bloqueo intacto.
 *    - Devuelve diagnóstico detallado para que el usuario conozca la falla.
 */
export function attemptUnblockMatch(
  match: ScheduledMatch,
  homeRosterParam?: Player[],
  awayRosterParam?: Player[]
): UnblockAttemptResult {
  const homeRoster = homeRosterParam ?? getCompleteClubRoster(match.homeTeam);
  const awayRoster = awayRosterParam ?? getCompleteClubRoster(match.awayTeam);
  const compType = match.competitionType || 'LIGA';

  const homeResolution = resolveCanonicalLineup(match.homeTeam, homeRoster, { compType });
  const awayResolution = resolveCanonicalLineup(match.awayTeam, awayRoster, { compType });

  if (homeResolution.status === 'RESOLVED' && awayResolution.status === 'RESOLVED') {
    removeBlockedMatch(match.id);
    return {
      unblocked: true,
      message: 'Alineaciones verificadas y válidas. El bloqueo del partido ha sido levantado satisfactoriamente.',
      homeResolution,
      awayResolution
    };
  }

  const errors: string[] = [];
  if (homeResolution.status !== 'RESOLVED') {
    errors.push(`${match.homeTeam.name}: ${translateBlockedReason(homeResolution.blockedReason)}`);
  }
  if (awayResolution.status !== 'RESOLVED') {
    errors.push(`${match.awayTeam.name}: ${translateBlockedReason(awayResolution.blockedReason)}`);
  }

  return {
    unblocked: false,
    message: `Alineación no válida aún: ${errors.join(' | ')}`,
    homeResolution,
    awayResolution
  };
}
