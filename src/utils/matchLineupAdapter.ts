/**
 * ADAPTADOR DE ALINEACIONES CANÓNICAS — FASE 1.4
 * 
 * Este módulo actúa como el único puente de elegibilidad e inspección táctica
 * entre las estructuras de datos de producción (Player, ClubProfile, LeagueStatsMap)
 * y el motor canónico aislado (CanonicalPlayerInput, CanonicalMatchInput).
 * 
 * REGLAS INMUTABLES:
 * 1. Resuelve exactamente 11 futbolistas reales por club.
 * 2. Jamás inventa jugadores, ratings, IDs ni posiciones sustitutas sintéticas.
 * 3. Comprueba lesiones mediante `statsMap[p.id]?.isInjured` O `player.isInjured` como mecanismo de producción.
 * 4. Comprueba suspensiones mediante `isPlayerSuspendedForCompetition(p.id, compType, statsMap)`.
 * 5. Si hay menos de 11 jugadores reales elegibles, NO fuerza un 11 inválido ni inventa jugadores:
 *    emite estado BLOCKED_INSUFFICIENT_ROSTER con metadatos diagnósticos completos.
 * 6. Starting XI OVR es estrictamente la media aritmética simple (suma / 11) sin redondear (float puro).
 * 7. Todo rating individual debe estar en el rango cerrado [35, 95] como número finito.
 *    Cualquier rating fuera de rango, NaN, null, undefined o Infinity provoca RECHAZO EXPLÍCITO
 *    (BLOCKED_INVALID_RATINGS) sin clamping ni sustitución silenciosa.
 * 8. Si existen IDs duplicados en la plantilla de entrada, se detecta y devuelve RECHAZO EXPLÍCITO
 *    (BLOCKED_DUPLICATE_IDS) con la lista de IDs duplicados, sin deduplicación silenciosa.
 * 9. Ordena los 11 titulares canónicamente: POR (1), DEF (2), MED (3), DEL (4), desempate por OVR desc, luego ID asc.
 * 10. Inmutabilidad estricta: ninguna función muta arrays u objetos de jugadores recibidos.
 */

import {
  Player,
  ClubProfile,
  LineupResolutionStatus,
  CanonicalBlockedReason,
  IneligiblePlayerDetail,
  InvalidPlayerRatingDetail,
  InvalidPlayerPositionDetail
} from '../types';
export type {
  LineupResolutionStatus,
  CanonicalBlockedReason,
  IneligiblePlayerDetail,
  InvalidPlayerRatingDetail,
  InvalidPlayerPositionDetail
};
import { CanonicalPlayerInput, PlayerPosition } from './canonicalMatchEngine';
import {
  isPlayerSuspendedForCompetition,
  getStoredPlayerStats,
  CompetitionType,
  LeagueStatsMap,
  PlayerStatsRecord
} from './playerStats';
import { getCompleteClubRoster } from './players';

export interface TacticalPreference {
  formation?: '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '5-4-1';
  confirmedStarterIds?: string[]; // IDs confirmados explícitamente por el usuario
}

export interface LineupResolutionOptions {
  compType?: CompetitionType;
  statsMap?: LeagueStatsMap;
  tacticalPreference?: TacticalPreference;
  clubId?: string;
}


export interface LineupResolutionResult {
  status: LineupResolutionStatus;
  clubId: string;
  clubName: string;
  starters: Player[]; // Exactamente 11 si status === 'RESOLVED', o lista parcial/vacía si bloqueado
  canonicalInputs: CanonicalPlayerInput[]; // Exactamente 11 si status === 'RESOLVED'
  startingXIOvr: number; // Float puro sin Math.round, 0 si bloqueado
  eligibleCount: number;
  ineligibleCount: number;
  blockedReason?: CanonicalBlockedReason;
  // Metadatos diagnósticos ampliados
  duplicateIds?: string[];
  invalidRatings?: InvalidPlayerRatingDetail[];
  invalidPositions?: InvalidPlayerPositionDetail[];
  ineligibleDetails?: IneligiblePlayerDetail[];
  rosterDeficit?: number;
  goalkeeperCount?: number;
}

/**
 * Orden jerárquico de posiciones para la presentación canónica del once.
 */
const POSITION_ORDER: Record<PlayerPosition, number> = {
  POR: 1,
  DEF: 2,
  MED: 3,
  DEL: 4
};

/**
 * Formaciones tácticas soportadas por la producción.
 */
export const SUPPORTED_FORMATIONS = [
  '4-4-2',
  '4-3-3',
  '4-2-3-1',
  '3-5-2',
  '5-3-2',
  '5-4-1'
] as const;

export type SupportedFormation = typeof SUPPORTED_FORMATIONS[number];

/**
 * Requisitos numéricos por posición según la formación táctica elegida.
 */
export const FORMATION_TARGETS: Record<SupportedFormation, Record<PlayerPosition, number>> = {
  '4-4-2': { POR: 1, DEF: 4, MED: 4, DEL: 2 },
  '4-3-3': { POR: 1, DEF: 4, MED: 3, DEL: 3 },
  '4-2-3-1': { POR: 1, DEF: 4, MED: 5, DEL: 1 },
  '3-5-2': { POR: 1, DEF: 3, MED: 5, DEL: 2 },
  '5-3-2': { POR: 1, DEF: 5, MED: 3, DEL: 2 },
  '5-4-1': { POR: 1, DEF: 5, MED: 4, DEL: 1 }
};

/**
 * Conjunto inmutable de posiciones canónicas oficiales válidas.
 */
export const VALID_CANONICAL_POSITIONS: readonly PlayerPosition[] = ['POR', 'DEF', 'MED', 'DEL'] as const;

/**
 * Validador estricto de posición de un jugador.
 * Solo acepta exactamente 'POR', 'DEF', 'MED' o 'DEL'.
 * No convierte automáticamente null, undefined, cadenas vacías ni valores desconocidos a 'MED'.
 */
export function validatePlayerPositionStrict(pos: any): { valid: boolean; position?: PlayerPosition } {
  if (typeof pos === 'string' && (pos === 'POR' || pos === 'DEF' || pos === 'MED' || pos === 'DEL')) {
    return { valid: true, position: pos };
  }
  return { valid: false };
}

/**
 * Valida y castea la posición de un jugador al tipo canónico.
 * Lanza un error estricto si se le pasa una posición inválida, impidiendo que datos corruptos
 * se oculten silenciosamente como 'MED'.
 */
export function validatePlayerPosition(pos: any): PlayerPosition {
  const check = validatePlayerPositionStrict(pos);
  if (!check.valid || !check.position) {
    throw new Error(`validatePlayerPosition: Posición inválida o corrupta detectada: "${pos}". Solo se aceptan 'POR', 'DEF', 'MED' y 'DEL'.`);
  }
  return check.position;
}

/**
 * Validador estricto de rating canónico.
 * Solo acepta números finitos dentro del rango cerrado [35, 95].
 * Devuelve un detalle estructurado si es inválido, o null si es válido.
 */
export function validateCanonicalRating(rating: any): { valid: boolean; reason?: InvalidPlayerRatingDetail['reason'] } {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    return { valid: false, reason: 'NOT_A_FINITE_NUMBER' };
  }
  if (rating < 35) {
    return { valid: false, reason: 'OUT_OF_RANGE_BELOW_35' };
  }
  if (rating > 95) {
    return { valid: false, reason: 'OUT_OF_RANGE_ABOVE_95' };
  }
  return { valid: true };
}

/**
 * Helper to obtain the PlayerStatsRecord for a given player in a statsMap,
 * supporting both composite keys (`${player.id}_${clubId}`) and single keys (`player.id`).
 * Does not match records belonging to other players.
 */
export function getPlayerStatsRecord(
  player: Player,
  statsMap: LeagueStatsMap | undefined,
  clubId?: string
): PlayerStatsRecord | undefined {
  if (!statsMap || !player || !player.id) return undefined;

  const resolvedClubId = clubId || (player as any).clubId;

  // 1. Check composite key first if clubId is known
  if (resolvedClubId) {
    const compositeKey = `${player.id}_${resolvedClubId}`;
    const compositeRec = statsMap[compositeKey];
    if (compositeRec && compositeRec.playerId === player.id) {
      return compositeRec;
    }
  }

  // 2. Check direct simple key
  const directRec = statsMap[player.id];
  if (directRec && directRec.playerId === player.id) {
    // If clubId is known and record specifies clubId, verify it matches
    if (resolvedClubId && directRec.clubId && directRec.clubId !== resolvedClubId) {
      // Different club; check if another record matches
    } else {
      return directRec;
    }
  }

  // 3. Search map entries ensuring strict playerId match
  const match = Object.values(statsMap).find(rec => {
    if (!rec || rec.playerId !== player.id) return false;
    if (resolvedClubId && rec.clubId && rec.clubId !== resolvedClubId) return false;
    return true;
  });

  return match;
}

/**
 * Determina si un jugador real está lesionado combinando:
 * 1. player.isInjured === true
 * 2. player.injuryWeeksRemaining > 0
 * 3. statsMap record: isInjured === true OR injuryWeeksRemaining > 0
 *    (buscado por clave compuesta `${player.id}_${clubId}`, clave simple `${player.id}`, o búsqueda exacta)
 */
export function isPlayerInjuredForMatch(
  player: Player,
  compType: CompetitionType = 'LIGA',
  statsMap?: LeagueStatsMap,
  clubId?: string
): boolean {
  if (!player || !player.id) return false;

  // 1. Verificación directa en el objeto Player de producción: isInjured === true
  if ((player as any).isInjured === true) {
    return true;
  }

  // 2. Verificación directa en el objeto Player de producción: injuryWeeksRemaining > 0
  const playerWeeks = (player as any).injuryWeeksRemaining;
  if (typeof playerWeeks === 'number' && Number.isFinite(playerWeeks) && playerWeeks > 0) {
    return true;
  }

  // 3. Verificación en statsMap (proporcionado o almacenado)
  const activeStatsMap = statsMap || getStoredPlayerStats(compType);
  const rec = getPlayerStatsRecord(player, activeStatsMap, clubId);

  if (rec) {
    if (rec.isInjured === true) {
      return true;
    }
    const recWeeks = rec.injuryWeeksRemaining;
    if (typeof recWeeks === 'number' && Number.isFinite(recWeeks) && recWeeks > 0) {
      return true;
    }
  }

  return false;
}

/**
 * Determina si un jugador real es elegible para el partido:
 * - No lesionado (según statsMap o player: isInjured === true o injuryWeeksRemaining > 0)
 * - No suspendido para la competición específica
 */
export function isPlayerEligibleForMatch(
  player: Player,
  compType: CompetitionType = 'LIGA',
  statsMap?: LeagueStatsMap,
  clubId?: string
): boolean {
  if (!player || !player.id) return false;

  // 1. Verificación de lesión completa
  if (isPlayerInjuredForMatch(player, compType, statsMap, clubId)) {
    return false;
  }

  // 2. Verificación de suspensión para la competición
  if (isPlayerSuspendedForCompetition(player.id, compType, statsMap)) {
    return false;
  }

  return true;
}

/**
 * Ordena canónicamente una lista de 11 jugadores titulares SIN mutar el array original:
 * 1. POR -> DEF -> MED -> DEL
 * 2. Mayor rating descendente
 * 3. Identificador de jugador ascendente (garantiza determinismo estricto)
 */
export function sortStartersCanonically(players: readonly Player[]): Player[] {
  return [...players].sort((a, b) => {
    const orderA = POSITION_ORDER[validatePlayerPosition(a.position)] || 99;
    const orderB = POSITION_ORDER[validatePlayerPosition(b.position)] || 99;
    if (orderA !== orderB) return orderA - orderB;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Calcula el Starting XI OVR canónico:
 * Media aritmética simple estricta (suma / 11) con precisión flotante pura.
 * SIN Math.round, SIN bonus artificiales, SIN clamping silencioso.
 * Lanza o devuelve 0 si la lista no contiene jugadores.
 */
export function calculateCanonicalStartingXIOvr(starters: readonly Player[]): number {
  if (!starters || starters.length === 0) return 0;
  let sum = 0;
  for (const p of starters) {
    const val = validateCanonicalRating(p.rating);
    if (!val.valid) {
      throw new Error(`Rating inválido para cálculo de Starting XI OVR: jugador ${p.id} rating=${p.rating}`);
    }
    sum += p.rating;
  }
  return sum / starters.length;
}

/**
 * Convierte un Player de producción a CanonicalPlayerInput SIN modificar el objeto original.
 * Requiere que el rating ya haya sido validado previamente en [35, 95].
 */
export function toCanonicalPlayerInput(
  player: Player,
  compType: CompetitionType = 'LIGA',
  statsMap?: LeagueStatsMap,
  clubId?: string
): CanonicalPlayerInput {
  const ratingVal = validateCanonicalRating(player.rating);
  if (!ratingVal.valid) {
    throw new Error(`toCanonicalPlayerInput: Rating inválido ${player.rating} en jugador ${player.id}`);
  }

  const activeStatsMap = statsMap || getStoredPlayerStats(compType);
  const isInjured = isPlayerInjuredForMatch(player, compType, activeStatsMap, clubId);
  const statsRec = getPlayerStatsRecord(player, activeStatsMap, clubId);
  const injuryWeeks = (player as any).injuryWeeksRemaining ?? statsRec?.injuryWeeksRemaining;
  const isSuspended = isPlayerSuspendedForCompetition(player.id, compType, activeStatsMap);

  return {
    playerId: player.id,
    position: validatePlayerPosition(player.position),
    rating: player.rating,
    isInjured,
    injuryWeeksRemaining: injuryWeeks,
    isSuspended
  };
}

/**
 * ADAPTADOR PRINCIPAL DE ALINEACIÓN CANÓNICA
 * 
 * Resuelve y valida los 11 titulares para un club específico y genera su representación canónica.
 * 
 * Jerarquía y Validaciones Estrictas:
 * 1. OBTENCIÓN DE PLANTILLA:
 *    - Si se pasa un `roster` (array de Player), se utiliza directamente.
 *    - Si no se pasa o es nulo/indefinido, se obtiene mediante `getCompleteClubRoster(club)`.
 *    - Si `getCompleteClubRoster` falla o no hay club, intenta `club.players || []`.
 * 2. DETECCIÓN DE IDS DUPLICADOS:
 *    - Si hay IDs duplicados en la plantilla de entrada, NO se deduplica silenciosamente.
 *    - Devuelve inmediatamente status `BLOCKED_DUPLICATE_IDS` con los IDs detectados.
 * 3. VALIDACIÓN ESTRICTA DE RATINGS:
 *    - Todos los jugadores deben tener rating finito en [35, 95].
 *    - Si algún jugador tiene rating fuera de rango, NaN o nulo, NO se clampa.
 *    - Devuelve status `BLOCKED_INVALID_RATINGS` con la lista de jugadores afectados.
 * 4. FILTRADO DE ELEGIBILIDAD (Lesiones y Suspensiones):
 *    - Comprueba lesiones (en statsMap y player.isInjured).
 *    - Comprueba suspensiones específicas para `compType`.
 * 5. VALIDACIÓN DE CANTIDAD DE ELEGIBLES:
 *    - Si hay < 11 elegibles -> emite `BLOCKED_INSUFFICIENT_ROSTER` con déficit y detalles.
 * 6. VALIDACIÓN DE PORTERO ELEGIBLE:
 *    - Debe existir al menos 1 portero ('POR') elegible en la plantilla.
 *    - Si no hay ningún arquero disponible, emite `BLOCKED_NO_GOALKEEPER`.
 * 7. SELECCIÓN DE LOS 11 TITULARES:
 *    - Prioriza titulares explícitos (confirmedStarterIds o flag isStarter).
 *    - Si faltan, complementa con los mejores suplentes elegibles según la formación elegida
 *      (soporta 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2, 5-4-1).
 *    - Garantiza exactamente 1 arquero en los 11 titulares.
 * 8. INMUTABILIDAD Y ORDEN CANÓNICO:
 *    - No modifica los objetos originales ni los arrays recibidos.
 *    - Ordena los 11 titulares canónicamente: POR -> DEF -> MED -> DEL, OVR desc, ID asc.
 * 9. Starting XI OVR:
 *    - Float puro exacto (suma / 11) sin Math.round.
 */
export function resolveCanonicalLineup(
  club: ClubProfile,
  roster: readonly Player[] | undefined | null,
  options?: LineupResolutionOptions
): LineupResolutionResult {
  const clubId = club?.id || 'unknown_club';
  const clubName = club?.name || 'Club Desconocido';
  const compType: CompetitionType = options?.compType || 'LIGA';
  const statsMap = options?.statsMap;
  const tacticalPref = options?.tacticalPreference;
  const requestedFormation = tacticalPref?.formation;
  const formation: SupportedFormation =
    requestedFormation && FORMATION_TARGETS[requestedFormation] ? requestedFormation : '4-4-2';

  // 1. Obtención de la plantilla de entrada
  let rawRoster: readonly Player[];
  if (Array.isArray(roster)) {
    rawRoster = roster;
  } else if (club) {
    try {
      const retrieved = getCompleteClubRoster(club);
      rawRoster = Array.isArray(retrieved) && retrieved.length > 0 ? retrieved : (club.players || []);
    } catch {
      rawRoster = club.players || [];
    }
  } else {
    rawRoster = [];
  }

  // 2. Detección estricta de IDs duplicados (CERO deduplicación silenciosa)
  const seenIds = new Set<string>();
  const duplicateIdSet = new Set<string>();
  for (const p of rawRoster) {
    if (!p || !p.id) continue;
    if (seenIds.has(p.id)) {
      duplicateIdSet.add(p.id);
    } else {
      seenIds.add(p.id);
    }
  }

  if (duplicateIdSet.size > 0) {
    const duplicateIds = Array.from(duplicateIdSet);
    return {
      status: 'BLOCKED_DUPLICATE_IDS',
      clubId,
      clubName,
      starters: [],
      canonicalInputs: [],
      startingXIOvr: 0,
      eligibleCount: 0,
      ineligibleCount: 0,
      blockedReason: 'BLOCKED_DUPLICATE_IDS',
      duplicateIds
    };
  }

  // 3. Validación estricta de ratings de la plantilla (CERO clamping silencioso)
  const invalidRatingsList: InvalidPlayerRatingDetail[] = [];
  for (const p of rawRoster) {
    if (!p) continue;
    const ratingCheck = validateCanonicalRating(p.rating);
    if (!ratingCheck.valid) {
      invalidRatingsList.push({
        playerId: p.id || 'unknown_player',
        playerName: p.name || 'Desconocido',
        invalidRating: p.rating,
        reason: ratingCheck.reason!
      });
    }
  }

  if (invalidRatingsList.length > 0) {
    return {
      status: 'BLOCKED_INVALID_RATINGS',
      clubId,
      clubName,
      starters: [],
      canonicalInputs: [],
      startingXIOvr: 0,
      eligibleCount: 0,
      ineligibleCount: 0,
      blockedReason: 'BLOCKED_INVALID_RATINGS',
      invalidRatings: invalidRatingsList
    };
  }

  // 4. Validación estricta de integridad posicional (CERO conversión silenciosa a MED)
  const invalidPositionsList: InvalidPlayerPositionDetail[] = [];
  for (const p of rawRoster) {
    if (!p) continue;
    const posCheck = validatePlayerPositionStrict(p.position);
    if (!posCheck.valid) {
      invalidPositionsList.push({
        playerId: p.id || 'unknown_player',
        playerName: p.name || 'Desconocido',
        invalidPosition: p.position,
        reason: 'NOT_A_VALID_POSITION'
      });
    }
  }

  if (invalidPositionsList.length > 0) {
    return {
      status: 'BLOCKED_INVALID_POSITIONS',
      clubId,
      clubName,
      starters: [],
      canonicalInputs: [],
      startingXIOvr: 0,
      eligibleCount: 0,
      ineligibleCount: 0,
      blockedReason: 'BLOCKED_INVALID_POSITIONS',
      invalidPositions: invalidPositionsList
    };
  }

  // 5. Filtrar jugadores estrictamente elegibles (lesiones y suspensiones)
  const eligiblePlayers: Player[] = [];
  const ineligibleDetails: IneligiblePlayerDetail[] = [];

  for (const player of rawRoster) {
    const reasons: ('INJURED' | 'SUSPENDED')[] = [];
    if (isPlayerInjuredForMatch(player, compType, statsMap, clubId)) {
      reasons.push('INJURED');
    }
    if (isPlayerSuspendedForCompetition(player.id, compType, statsMap)) {
      reasons.push('SUSPENDED');
    }

    if (reasons.length === 0) {
      eligiblePlayers.push(player);
    } else {
      ineligibleDetails.push({ player, reasons });
    }
  }

  const eligibleCount = eligiblePlayers.length;
  const ineligibleCount = ineligibleDetails.length;

  // 6. Si no hay al menos 11 jugadores reales elegibles -> BLOCKED_INSUFFICIENT_ROSTER
  if (eligibleCount < 11) {
    return {
      status: 'BLOCKED_INSUFFICIENT_ROSTER',
      clubId,
      clubName,
      starters: eligiblePlayers,
      canonicalInputs: eligiblePlayers.map(p => toCanonicalPlayerInput(p, compType, statsMap, clubId)),
      startingXIOvr: 0,
      eligibleCount,
      ineligibleCount,
      blockedReason: 'BLOCKED_INSUFFICIENT_ROSTER',
      rosterDeficit: 11 - eligibleCount,
      ineligibleDetails
    };
  }

  // 7. Validación de portero elegible
  const eligibleGoalkeepers = eligiblePlayers.filter(p => validatePlayerPosition(p.position) === 'POR');
  if (eligibleGoalkeepers.length === 0) {
    return {
      status: 'BLOCKED_NO_GOALKEEPER',
      clubId,
      clubName,
      starters: [],
      canonicalInputs: [],
      startingXIOvr: 0,
      eligibleCount,
      ineligibleCount,
      blockedReason: 'BLOCKED_NO_GOALKEEPER',
      goalkeeperCount: 0,
      ineligibleDetails
    };
  }

  // 8. Resolución táctica de los 11 titulares
  const confirmedIdsSet = new Set<string>(tacticalPref?.confirmedStarterIds || []);
  const hasExplicitConfirmedIds = confirmedIdsSet.size > 0;

  // Identificar candidatos marcados como titulares por usuario o estado del club
  const baseStarters = eligiblePlayers.filter(p => {
    if (hasExplicitConfirmedIds) {
      return confirmedIdsSet.has(p.id);
    }
    return Boolean(p.isStarter);
  });

  let selectedStarters: Player[] = [];

  // Separar los titulares base en arqueros y de campo
  const baseGK = baseStarters.filter(p => validatePlayerPosition(p.position) === 'POR').sort((a, b) => b.rating - a.rating);
  const baseField = baseStarters.filter(p => validatePlayerPosition(p.position) !== 'POR').sort((a, b) => b.rating - a.rating);

  // Garantizar exactamente 1 arquero
  const chosenIds = new Set<string>();
  let selectedGK: Player;
  if (baseGK.length > 0) {
    selectedGK = baseGK[0];
  } else {
    // Si no había arquero en los titulares confirmados, tomar el mejor arquero elegible de la plantilla
    selectedGK = [...eligibleGoalkeepers].sort((a, b) => b.rating - a.rating)[0];
  }
  selectedStarters.push(selectedGK);
  chosenIds.add(selectedGK.id);

  // Añadir jugadores de campo confirmados elegibles (hasta un máximo de 10)
  for (const fieldPlayer of baseField) {
    if (selectedStarters.length >= 11) break;
    if (!chosenIds.has(fieldPlayer.id)) {
      selectedStarters.push(fieldPlayer);
      chosenIds.add(fieldPlayer.id);
    }
  }

  // Si aún faltan jugadores para llegar a 11, complementar con suplentes elegibles
  if (selectedStarters.length < 11) {
    // Banco de suplentes elegibles de campo disponibles ordenados por rating desc
    const fieldBenchPool = eligiblePlayers
      .filter(p => !chosenIds.has(p.id) && validatePlayerPosition(p.position) !== 'POR')
      .sort((a, b) => b.rating - a.rating);

    // Conteo actual de jugadores de campo por posición
    const currentCounts: Record<PlayerPosition, number> = {
      POR: 1,
      DEF: selectedStarters.filter(p => validatePlayerPosition(p.position) === 'DEF').length,
      MED: selectedStarters.filter(p => validatePlayerPosition(p.position) === 'MED').length,
      DEL: selectedStarters.filter(p => validatePlayerPosition(p.position) === 'DEL').length
    };

    const targetCounts = FORMATION_TARGETS[formation];

    // Paso 7a: Intentar cubrir puestos deficitarios según formación con suplentes de la misma posición
    for (const pos of ['DEF', 'MED', 'DEL'] as const) {
      const needed = Math.max(0, targetCounts[pos] - currentCounts[pos]);
      if (needed > 0) {
        const matchingSubs = fieldBenchPool.filter(p => validatePlayerPosition(p.position) === pos);
        for (const sub of matchingSubs) {
          if (currentCounts[pos] >= targetCounts[pos] || selectedStarters.length >= 11) break;
          if (!chosenIds.has(sub.id)) {
            selectedStarters.push(sub);
            chosenIds.add(sub.id);
            currentCounts[pos]++;
          }
        }
      }
    }

    // Paso 7b: Si aún no llegamos a 11 (ej. no hay suficientes defensas), completar con los mejores suplentes restantes
    for (const sub of fieldBenchPool) {
      if (selectedStarters.length >= 11) break;
      if (!chosenIds.has(sub.id)) {
        selectedStarters.push(sub);
        chosenIds.add(sub.id);
      }
    }

    // Paso 7c: En caso extremo de que solo hubiera arqueros en el banco restante y se necesitan para llegar a 11
    if (selectedStarters.length < 11) {
      const remainingAny = eligiblePlayers.filter(p => !chosenIds.has(p.id)).sort((a, b) => b.rating - a.rating);
      for (const sub of remainingAny) {
        if (selectedStarters.length >= 11) break;
        if (!chosenIds.has(sub.id)) {
          selectedStarters.push(sub);
          chosenIds.add(sub.id);
        }
      }
    }
  }

  // 8. Orden canónico estricto de los 11 titulares (inmutable)
  const finalOrderedStarters = sortStartersCanonically(selectedStarters);

  // 9. Cálculo exacto de Starting XI OVR (media aritmética simple no redondeada)
  const xiOvr = calculateCanonicalStartingXIOvr(finalOrderedStarters);

  // 10. Generación de CanonicalPlayerInput[] para el Match Engine
  const canonicalInputs = finalOrderedStarters.map(p => toCanonicalPlayerInput(p, compType, statsMap, clubId));

  return {
    status: 'RESOLVED',
    clubId,
    clubName,
    starters: finalOrderedStarters,
    canonicalInputs,
    startingXIOvr: xiOvr,
    eligibleCount,
    ineligibleCount,
    ineligibleDetails,
    goalkeeperCount: eligibleGoalkeepers.length
  };
}

/**
 * Traduce una razón de bloqueo canónica a un mensaje legible en español para la interfaz.
 */
export function translateBlockedReason(reason?: string): string {
  switch (reason) {
    case 'BLOCKED_INSUFFICIENT_ROSTER': return 'Plantel Insuficiente (< 11 jugadores elegibles)';
    case 'BLOCKED_INVALID_RATINGS': return 'Ratings Inválidos (< 35 o no finitos)';
    case 'BLOCKED_INVALID_POSITIONS': return 'Posiciones Inválidas (deben ser POR, DEF, MED, DEL)';
    case 'BLOCKED_DUPLICATE_IDS': return 'IDs de Jugadores Duplicados';
    case 'BLOCKED_NO_GOALKEEPER': return 'Sin Arquero Titular (POR)';
    default: return reason ? `Bloqueado: ${reason}` : 'Alineación Bloqueada';
  }
}

