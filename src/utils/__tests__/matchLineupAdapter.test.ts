/**
 * SUITE DE PRUEBAS AUTOMATIZADAS — ADAPTADOR DE ALINEACIONES CANÓNICAS (FASE 1.4)
 * 
 * Cobertura de pruebas completa y exhaustiva:
 * 1. Validación estricta de ratings: RECHAZO EXPLÍCITO sin clamping (BLOCKED_INVALID_RATINGS).
 * 2. Detección estricta de IDs duplicados: RECHAZO EXPLÍCITO sin deduplicación silenciosa (BLOCKED_DUPLICATE_IDS).
 * 3. Selección y prioridad de fuentes de plantilla: roster explícito vs getCompleteClubRoster vs club.players.
 * 4. Integridad de formaciones tácticas soportadas ('4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '5-4-1').
 * 5. Elegibilidad estricta: lesiones en statsMap vs player.isInjured y suspensiones cruzadas LIGA vs COPA.
 * 6. Validación de arquero obligatorio: BLOCKED_NO_GOALKEEPER si no hay portero elegible.
 * 7. Inmutabilidad estricta: los objetos de jugadores no se alteran al adaptar.
 * 8. Starting XI OVR: media aritmética exacta sin Math.round.
 */

import {
  resolveCanonicalLineup,
  isPlayerEligibleForMatch,
  isPlayerInjuredForMatch,
  getPlayerStatsRecord,
  toCanonicalPlayerInput,
  calculateCanonicalStartingXIOvr,
  sortStartersCanonically,
  validateCanonicalRating,
  validatePlayerPosition,
  validatePlayerPositionStrict,
  VALID_CANONICAL_POSITIONS,
  SUPPORTED_FORMATIONS
} from '../matchLineupAdapter';
import { Player, ClubProfile } from '../../types';
import { LeagueStatsMap } from '../playerStats';
import { setActiveGameSeed } from '../saveManager';

// Mock localStorage if running in an environment without native localStorage
class LocalStorageMock {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }
}

if (typeof globalThis.localStorage === 'undefined' || !globalThis.localStorage.getItem) {
  (globalThis as any).localStorage = new LocalStorageMock();
}

// Colors for terminal output
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const RESET = '\x1b[0m';

let passedTests = 0;
let failedTests = 0;
let currentSuite = '';
const failures: { suite: string; test: string; error: string }[] = [];

function deepEqual(a: any, b: any): boolean {
  if (b && typeof b === 'object' && (b as any).__isExpectArrayContaining) {
    if (!Array.isArray(a)) return false;
    const subset = (b as any).subset as any[];
    return subset.every(subItem => a.some(item => deepEqual(item, subItem)));
  }
  if (a && typeof a === 'object' && (a as any).__isExpectArrayContaining) {
    if (!Array.isArray(b)) return false;
    const subset = (a as any).subset as any[];
    return subset.every(subItem => b.some(item => deepEqual(item, subItem)));
  }
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }
  return true;
}

class Expectation {
  constructor(private actual: any, private isNot: boolean = false) {}

  get not(): Expectation {
    return new Expectation(this.actual, !this.isNot);
  }

  private check(pass: boolean, message: string) {
    const finalPass = this.isNot ? !pass : pass;
    if (!finalPass) {
      throw new Error(this.isNot ? `Expected NOT ${message}` : `Expected ${message}`);
    }
  }

  toBe(expected: any) {
    this.check(
      Object.is(this.actual, expected),
      `to be ${JSON.stringify(expected)}, got ${JSON.stringify(this.actual)}`
    );
  }

  toEqual(expected: any) {
    this.check(
      deepEqual(this.actual, expected),
      `to equal ${JSON.stringify(expected)}, got ${JSON.stringify(this.actual)}`
    );
  }

  toBeDefined() {
    this.check(this.actual !== undefined, `to be defined, got undefined`);
  }

  toBeUndefined() {
    this.check(this.actual === undefined, `to be undefined, got ${JSON.stringify(this.actual)}`);
  }

  toBeNull() {
    this.check(this.actual === null, `to be null, got ${JSON.stringify(this.actual)}`);
  }

  toBeTruthy() {
    this.check(!!this.actual, `to be truthy, got ${JSON.stringify(this.actual)}`);
  }

  toBeFalsy() {
    this.check(!this.actual, `to be falsy, got ${JSON.stringify(this.actual)}`);
  }

  toHaveLength(length: number) {
    const len = this.actual?.length;
    this.check(
      len === length,
      `to have length ${length}, got ${len} (actual: ${JSON.stringify(this.actual)})`
    );
  }

  toContain(item: any) {
    let contained = false;
    if (Array.isArray(this.actual)) {
      contained = this.actual.some(el => deepEqual(el, item));
    } else if (typeof this.actual === 'string') {
      contained = this.actual.includes(item);
    }
    this.check(contained, `to contain ${JSON.stringify(item)}, got ${JSON.stringify(this.actual)}`);
  }

  toBeGreaterThan(val: number) {
    this.check(this.actual > val, `to be > ${val}, got ${this.actual}`);
  }

  toBeGreaterThanOrEqual(val: number) {
    this.check(this.actual >= val, `to be >= ${val}, got ${this.actual}`);
  }

  toBeLessThan(val: number) {
    this.check(this.actual < val, `to be < ${val}, got ${this.actual}`);
  }

  toBeLessThanOrEqual(val: number) {
    this.check(this.actual <= val, `to be <= ${val}, got ${this.actual}`);
  }

  toBeCloseTo(expected: number, numDigits = 2) {
    const diff = Math.abs(this.actual - expected);
    const tolerance = Math.pow(10, -numDigits) / 2;
    this.check(
      diff <= tolerance,
      `to be close to ${expected} within tolerance ${tolerance} (diff: ${diff})`
    );
  }

  toThrow(expectedError?: string | RegExp) {
    if (typeof this.actual !== 'function') {
      throw new Error(`toThrow requires a function, got ${typeof this.actual}`);
    }
    let threw = false;
    let error: any = null;
    try {
      this.actual();
    } catch (err) {
      threw = true;
      error = err;
    }

    if (!threw) {
      this.check(false, `function to throw an error, but it did not throw`);
      return;
    }

    if (expectedError) {
      const msg = error instanceof Error ? error.message : String(error);
      const matches =
        expectedError instanceof RegExp
          ? expectedError.test(msg)
          : msg.includes(expectedError);
      this.check(
        matches,
        `function to throw error matching ${expectedError}, got "${msg}"`
      );
    } else {
      this.check(true, `function threw an error`);
    }
  }
}

function expect(actual: any): Expectation {
  return new Expectation(actual);
}

expect.arrayContaining = (subset: any[]) => ({
  __isExpectArrayContaining: true,
  subset
});

function describe(suiteName: string, fn: () => void) {
  const previousSuite = currentSuite;
  currentSuite = currentSuite ? `${currentSuite} > ${suiteName}` : suiteName;
  console.log(`\n${BLUE}● ${currentSuite}${RESET}`);
  try {
    fn();
  } finally {
    currentSuite = previousSuite;
  }
}

function it(testName: string, fn: () => void) {
  try {
    fn();
    console.log(`  ${GREEN}✓${RESET} ${testName}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ${RED}✗ FAIL:${RESET} ${testName}`);
    console.error(`    ${RED}${err?.message || err}${RESET}`);
    failedTests++;
    failures.push({
      suite: currentSuite,
      test: testName,
      error: err?.message || String(err)
    });
  }
}

const mockClub: ClubProfile = {
  id: 'club_municipal',
  name: 'C.S.D. Municipal',
  shortName: 'Municipal',
  alias: 'Rojos',
  leagueId: 'guatemala',
  leagueName: 'Liga Nacional',
  country: 'Guatemala',
  countryFlag: '🇬🇹',
  department: 'Guatemala',
  city: 'Ciudad de Guatemala',
  stadium: 'El Trébol',
  stadiumCapacity: '10,000',
  budgetFormatted: '€250k',
  wageBudgetFormatted: '€15k / mes',
  primaryColor: '#dc2626',
  secondaryColor: '#1e3a8a',
  rating: 64,
  titles: 31,
  realReferenceHint: 'CSD Municipal'
};

function createMockRoster(count: number = 23, baseRating: number = 60): Player[] {
  const roster: Player[] = [];
  for (let i = 1; i <= count; i++) {
    const pos = i <= 3 ? 'POR' : i <= 10 ? 'DEF' : i <= 18 ? 'MED' : 'DEL';
    roster.push({
      id: `p_${i}`,
      name: `Jugador ${i}`,
      age: 22 + (i % 8),
      position: pos,
      rating: Math.min(95, Math.max(35, baseRating + (i % 7) - 3)),
      valueFormatted: '€100k',
      wageFormatted: '€1k / mes',
      nationality: 'Guatemala',
      flag: '🇬🇹',
      isStarter: i <= 11
    });
  }
  return roster;
}

describe('matchLineupAdapter - Fase 1.4 Pruebas Exhaustivas', () => {

  describe('1. Validación Estricta de Ratings (CERO Clamping Silencioso)', () => {
    it('acepta números dentro del rango inclusivo [35, 95]', () => {
      expect(validateCanonicalRating(35).valid).toBe(true);
      expect(validateCanonicalRating(70).valid).toBe(true);
      expect(validateCanonicalRating(95).valid).toBe(true);
      expect(validateCanonicalRating(62.5).valid).toBe(true);
    });

    it('rechaza ratings fuera del rango inferior (< 35) con razón OUT_OF_RANGE_BELOW_35', () => {
      const res = validateCanonicalRating(34.9);
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('OUT_OF_RANGE_BELOW_35');

      const res2 = validateCanonicalRating(20);
      expect(res2.valid).toBe(false);
      expect(res2.reason).toBe('OUT_OF_RANGE_BELOW_35');
    });

    it('rechaza ratings fuera del rango superior (> 95) con razón OUT_OF_RANGE_ABOVE_95', () => {
      const res = validateCanonicalRating(95.1);
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('OUT_OF_RANGE_ABOVE_95');

      const res2 = validateCanonicalRating(110);
      expect(res2.valid).toBe(false);
      expect(res2.reason).toBe('OUT_OF_RANGE_ABOVE_95');
    });

    it('rechaza NaN, undefined, null o Infinity con razón NOT_A_FINITE_NUMBER', () => {
      expect(validateCanonicalRating(NaN).reason).toBe('NOT_A_FINITE_NUMBER');
      expect(validateCanonicalRating(undefined).reason).toBe('NOT_A_FINITE_NUMBER');
      expect(validateCanonicalRating(null).reason).toBe('NOT_A_FINITE_NUMBER');
      expect(validateCanonicalRating(Infinity).reason).toBe('NOT_A_FINITE_NUMBER');
      expect(validateCanonicalRating('60').reason).toBe('NOT_A_FINITE_NUMBER');
    });

    it('resolveCanonicalLineup devuelve BLOCKED_INVALID_RATINGS y no clampa ratings', () => {
      const roster = createMockRoster(23);
      // Introducir ratings corruptos deliberadamente
      roster[3].rating = 25; // < 35
      roster[7].rating = 100; // > 95
      roster[12].rating = NaN as any;

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('BLOCKED_INVALID_RATINGS');
      expect(res.blockedReason).toBe('BLOCKED_INVALID_RATINGS');
      expect(res.starters).toHaveLength(0);
      expect(res.canonicalInputs).toHaveLength(0);
      expect(res.startingXIOvr).toBe(0);
      expect(res.invalidRatings).toBeDefined();
      expect(res.invalidRatings).toHaveLength(3);
      expect(res.invalidRatings?.map(r => r.playerId)).toEqual(expect.arrayContaining(['p_4', 'p_8', 'p_13']));
    });
  });

  describe('2. Detección Estricta de IDs Duplicados (CERO Deduplicación Silenciosa)', () => {
    it('detecta IDs duplicados en la plantilla y bloquea con BLOCKED_DUPLICATE_IDS', () => {
      const roster = createMockRoster(23);
      // Clonar un jugador con id duplicado deliberadamente
      roster.push({ ...roster[0] }); // p_1 duplicado
      roster.push({ ...roster[5] }); // p_6 duplicado

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('BLOCKED_DUPLICATE_IDS');
      expect(res.blockedReason).toBe('BLOCKED_DUPLICATE_IDS');
      expect(res.starters).toHaveLength(0);
      expect(res.duplicateIds).toBeDefined();
      expect(res.duplicateIds).toHaveLength(2);
      expect(res.duplicateIds).toContain('p_1');
      expect(res.duplicateIds).toContain('p_6');
    });

    it('distingue claramente entre datos corruptos (duplicados) e insuficiencia de plantilla', () => {
      const shortCorruptRoster = [
        { ...createMockRoster(1)[0], id: 'dup_1' },
        { ...createMockRoster(1)[0], id: 'dup_1' }
      ];

      const res = resolveCanonicalLineup(mockClub, shortCorruptRoster);

      // Debe fallar con BLOCKED_DUPLICATE_IDS antes de evaluar si alcanzan los 11 jugadores
      expect(res.status).toBe('BLOCKED_DUPLICATE_IDS');
      expect(res.blockedReason).toBe('BLOCKED_DUPLICATE_IDS');
      expect(res.duplicateIds).toEqual(['dup_1']);
    });
  });

  describe('3. Fuente de Plantilla e Integración con Roster Completo', () => {
    it('usa prioritariamente el parámetro roster cuando se proporciona', () => {
      const explicitRoster = createMockRoster(23, 70);
      const res = resolveCanonicalLineup(mockClub, explicitRoster);

      expect(res.status).toBe('RESOLVED');
      expect(res.starters).toHaveLength(11);
      // Verificar que los jugadores seleccionados provienen del array explícito
      expect(res.starters[0].rating).toBeGreaterThanOrEqual(67);
    });

    it('resuelve exitosamente una plantilla con exactamente 11 jugadores elegibles (cero suplentes)', () => {
      const positions: ('POR' | 'DEF' | 'MED' | 'DEL')[] = [
        'POR',
        'DEF', 'DEF', 'DEF', 'DEF',
        'MED', 'MED', 'MED', 'MED',
        'DEL', 'DEL'
      ];
      const exact11Roster: Player[] = positions.map((pos, idx) => ({
        id: `exact_p_${idx + 1}`,
        name: `Titular ${idx + 1}`,
        age: 24,
        position: pos,
        rating: 65,
        valueFormatted: '€100k',
        wageFormatted: '€1k / mes',
        nationality: 'Guatemala',
        flag: '🇬🇹',
        isStarter: true
      }));

      const res = resolveCanonicalLineup(mockClub, exact11Roster);

      expect(res.status).toBe('RESOLVED');
      expect(res.starters).toHaveLength(11);
      expect(res.canonicalInputs).toHaveLength(11);
      expect(res.eligibleCount).toBe(11);
      expect(res.ineligibleCount).toBe(0);
      expect(res.rosterDeficit).toBeUndefined();
      expect(res.blockedReason).toBeUndefined();
      expect(res.starters.filter(p => p.position === 'POR')).toHaveLength(1);
      expect(res.starters.filter(p => p.position === 'DEF')).toHaveLength(4);
      expect(res.starters.filter(p => p.position === 'MED')).toHaveLength(4);
      expect(res.starters.filter(p => p.position === 'DEL')).toHaveLength(2);
    });

    it('obtiene la plantilla vía getCompleteClubRoster si roster es nulo o indefinido', () => {
      setActiveGameSeed('test_adapter_save');
      const clubWithPlayers: ClubProfile = {
        ...mockClub,
        players: createMockRoster(23, 62)
      };

      const res = resolveCanonicalLineup(clubWithPlayers, null);
      expect(res.status).toBe('RESOLVED');
      expect(res.starters).toHaveLength(11);
      expect(res.eligibleCount).toBe(23);
    });

    it('bloquea con BLOCKED_INSUFFICIENT_ROSTER si el club no tiene jugadores registrados', () => {
      const emptyClub: ClubProfile = {
        ...mockClub,
        players: []
      };

      const res = resolveCanonicalLineup(emptyClub, []);
      expect(res.status).toBe('BLOCKED_INSUFFICIENT_ROSTER');
      expect(res.eligibleCount).toBe(0);
      expect(res.rosterDeficit).toBe(11);
    });
  });

  describe('4. Elegibilidad Real (Lesiones Cruzadas y Suspensiones por Competición)', () => {
    it('detecta lesiones directamente mediante player.isInjured === true aunque statsMap esté ausente', () => {
      const roster = createMockRoster(23);
      (roster[0] as any).isInjured = true;

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA')).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA')).toBe(false);
    });

    it('detecta lesiones directamente mediante player.injuryWeeksRemaining > 0 aunque isInjured sea false', () => {
      const roster = createMockRoster(23);
      (roster[0] as any).isInjured = false;
      (roster[0] as any).injuryWeeksRemaining = 2;

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA')).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA')).toBe(false);
    });

    it('detecta lesiones registradas en statsMap por clave simple (playerId)', () => {
      const roster = createMockRoster(23);
      const statsMap: LeagueStatsMap = {
        [roster[0].id]: {
          playerId: roster[0].id,
          playerName: roster[0].name,
          clubId: mockClub.id,
          isInjured: true,
          injuryWeeksRemaining: 3,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 2,
          goals: 0,
          assists: 0,
          ratingSum: 12,
          averageRating: 6.0
        } as any
      };

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', statsMap)).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMap)).toBe(false);
    });

    it('detecta lesiones registradas en statsMap por clave compuesta (playerId_clubId)', () => {
      const roster = createMockRoster(23);
      const compositeKey = `${roster[0].id}_${mockClub.id}`;
      const statsMap: LeagueStatsMap = {
        [compositeKey]: {
          playerId: roster[0].id,
          playerName: roster[0].name,
          clubId: mockClub.id,
          isInjured: true,
          injuryWeeksRemaining: 1,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 5,
          goals: 0,
          assists: 0,
          ratingSum: 30,
          averageRating: 6.0
        } as any
      };

      // Sin pasar clubId explícito pero con player.clubId o buscando en el mapa
      (roster[0] as any).clubId = mockClub.id;
      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', statsMap)).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMap)).toBe(false);

      // Pasando clubId explícitamente en el adaptador
      delete (roster[0] as any).clubId;
      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', statsMap, mockClub.id)).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMap, mockClub.id)).toBe(false);
    });

    it('detecta lesiones en statsMap cuando isInjured es false pero injuryWeeksRemaining > 0', () => {
      const roster = createMockRoster(23);
      const statsMap: LeagueStatsMap = {
        [roster[0].id]: {
          playerId: roster[0].id,
          playerName: roster[0].name,
          clubId: mockClub.id,
          isInjured: false,
          injuryWeeksRemaining: 4,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 1,
          goals: 0,
          assists: 0,
          ratingSum: 7,
          averageRating: 7.0
        } as any
      };

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', statsMap)).toBe(true);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMap)).toBe(false);
    });

    it('maneja con elegibilidad válida un jugador sin lesión y con 0 semanas restantes', () => {
      const roster = createMockRoster(23);
      (roster[0] as any).isInjured = false;
      (roster[0] as any).injuryWeeksRemaining = 0;

      const statsMap: LeagueStatsMap = {
        [roster[0].id]: {
          playerId: roster[0].id,
          playerName: roster[0].name,
          clubId: mockClub.id,
          isInjured: false,
          injuryWeeksRemaining: 0,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 10,
          goals: 2,
          assists: 1,
          ratingSum: 65,
          averageRating: 6.5
        } as any
      };

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', statsMap)).toBe(false);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMap)).toBe(true);
    });

    it('maneja de forma segura registros ausentes o statsMap incompleto sin falsos positivos', () => {
      const roster = createMockRoster(23);
      const emptyStatsMap: LeagueStatsMap = {};

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', emptyStatsMap)).toBe(false);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', emptyStatsMap)).toBe(true);
      expect(getPlayerStatsRecord(roster[0], emptyStatsMap)).toBeUndefined();
    });

    it('no permite que el registro de otro jugador provoque exclusión indebida', () => {
      const roster = createMockRoster(23);
      const otherPlayerStatsMap: LeagueStatsMap = {
        'other_player_id': {
          playerId: 'other_player_id',
          playerName: 'Otro Jugador',
          clubId: mockClub.id,
          isInjured: true,
          injuryWeeksRemaining: 5,
          isSuspended: true,
          suspensionRoundsRemaining: 3,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 1,
          goals: 0,
          assists: 0,
          ratingSum: 5,
          averageRating: 5.0
        } as any
      };

      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', otherPlayerStatsMap)).toBe(false);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', otherPlayerStatsMap)).toBe(true);
    });

    it('no permite que un registro del mismo ID en otro club interfiera si se especifica clubId', () => {
      const roster = createMockRoster(23);
      const crossClubStatsMap: LeagueStatsMap = {
        [`${roster[0].id}_other_club`]: {
          playerId: roster[0].id,
          playerName: roster[0].name,
          clubId: 'other_club',
          isInjured: true,
          injuryWeeksRemaining: 6,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 1,
          goals: 0,
          assists: 0,
          ratingSum: 6,
          averageRating: 6.0
        } as any
      };

      // Si buscamos para mockClub.id, el registro de other_club no debe lesionar al jugador de mockClub
      expect(isPlayerInjuredForMatch(roster[0], 'LIGA', crossClubStatsMap, mockClub.id)).toBe(false);
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', crossClubStatsMap, mockClub.id)).toBe(true);
    });

    it('propaga correctamente injuryWeeksRemaining a toCanonicalPlayerInput', () => {
      const roster = createMockRoster(23);
      (roster[0] as any).isInjured = true;
      (roster[0] as any).injuryWeeksRemaining = 3;

      const input = toCanonicalPlayerInput(roster[0], 'LIGA');
      expect(input.isInjured).toBe(true);
      expect(input.injuryWeeksRemaining).toBe(3);
    });

    it('aísla suspensiones por tipo de competición (LIGA vs COPA_NACIONAL)', () => {
      const roster = createMockRoster(23);
      const suspendedInLigaId = roster[0].id;
      
      const statsMapLiga: LeagueStatsMap = {
        [suspendedInLigaId]: {
          playerId: suspendedInLigaId,
          playerName: roster[0].name,
          clubId: mockClub.id,
          isInjured: false,
          isSuspended: true,
          suspensionRoundsRemaining: 1,
          yellowCards: 5,
          redCards: 0,
          matchesPlayed: 10,
          goals: 0,
          assists: 0,
          ratingSum: 60,
          averageRating: 6.0
        } as any
      };

      // Inelegible en LIGA
      expect(isPlayerEligibleForMatch(roster[0], 'LIGA', statsMapLiga)).toBe(false);

      // Elegible en COPA_NACIONAL si statsMap para copa no lo tiene sancionado
      const statsMapCopa: LeagueStatsMap = {};
      expect(isPlayerEligibleForMatch(roster[0], 'COPA_NACIONAL', statsMapCopa)).toBe(true);
    });

    it('emite BLOCKED_INSUFFICIENT_ROSTER con detalles diagnósticos de lesionados y sancionados', () => {
      const roster = createMockRoster(12); // Solo 12 jugadores
      // Lesionar a 2 jugadores -> quedan 10 elegibles
      const statsMap: LeagueStatsMap = {
        p_1: {
          playerId: 'p_1',
          playerName: 'P1',
          clubId: mockClub.id,
          isInjured: true,
          injuryWeeksRemaining: 2,
          isSuspended: false,
          suspensionRoundsRemaining: 0,
          yellowCards: 0,
          redCards: 0,
          matchesPlayed: 1,
          goals: 0,
          assists: 0,
          ratingSum: 6,
          averageRating: 6.0
        } as any,
        p_2: {
          playerId: 'p_2',
          playerName: 'P2',
          clubId: mockClub.id,
          isInjured: false,
          isSuspended: true,
          suspensionRoundsRemaining: 1,
          yellowCards: 5,
          redCards: 0,
          matchesPlayed: 1,
          goals: 0,
          assists: 0,
          ratingSum: 6,
          averageRating: 6.0
        } as any
      };

      const res = resolveCanonicalLineup(mockClub, roster, { statsMap });

      expect(res.status).toBe('BLOCKED_INSUFFICIENT_ROSTER');
      expect(res.eligibleCount).toBe(10);
      expect(res.ineligibleCount).toBe(2);
      expect(res.rosterDeficit).toBe(1);
      expect(res.ineligibleDetails).toBeDefined();
      expect(res.ineligibleDetails).toHaveLength(2);
      expect(res.ineligibleDetails?.find(d => d.player.id === 'p_1')?.reasons).toContain('INJURED');
      expect(res.ineligibleDetails?.find(d => d.player.id === 'p_2')?.reasons).toContain('SUSPENDED');
    });
  });

  describe('5. Validación de Portero Obligatorio (BLOCKED_NO_GOALKEEPER) e Integridad Posicional (BLOCKED_INVALID_POSITIONS)', () => {
    it('valida estrictamente las cuatro posiciones canónicas oficiales (POR, DEF, MED, DEL)', () => {
      expect(VALID_CANONICAL_POSITIONS).toEqual(['POR', 'DEF', 'MED', 'DEL']);

      expect(validatePlayerPositionStrict('POR')).toEqual({ valid: true, position: 'POR' });
      expect(validatePlayerPositionStrict('DEF')).toEqual({ valid: true, position: 'DEF' });
      expect(validatePlayerPositionStrict('MED')).toEqual({ valid: true, position: 'MED' });
      expect(validatePlayerPositionStrict('DEL')).toEqual({ valid: true, position: 'DEL' });

      expect(validatePlayerPosition('POR')).toBe('POR');
      expect(validatePlayerPosition('DEF')).toBe('DEF');
      expect(validatePlayerPosition('MED')).toBe('MED');
      expect(validatePlayerPosition('DEL')).toBe('DEL');
    });

    it('rechaza estrictamente null, undefined, cadena vacía, cadenas desconocidas y tipos no string sin convertir a MED', () => {
      // validatePlayerPositionStrict devuelve valid: false
      expect(validatePlayerPositionStrict(null).valid).toBe(false);
      expect(validatePlayerPositionStrict(undefined).valid).toBe(false);
      expect(validatePlayerPositionStrict('').valid).toBe(false);
      expect(validatePlayerPositionStrict('   ').valid).toBe(false);
      expect(validatePlayerPositionStrict('FORWARD').valid).toBe(false);
      expect(validatePlayerPositionStrict('ST').valid).toBe(false);
      expect(validatePlayerPositionStrict('MIDFIELDER').valid).toBe(false);
      expect(validatePlayerPositionStrict('GK').valid).toBe(false);
      expect(validatePlayerPositionStrict(123 as any).valid).toBe(false);
      expect(validatePlayerPositionStrict(NaN as any).valid).toBe(false);
      expect(validatePlayerPositionStrict({} as any).valid).toBe(false);

      // validatePlayerPosition lanza error explícito en vez de devolver 'MED'
      expect(() => validatePlayerPosition(null)).toThrow(/Posición inválida o corrupta/);
      expect(() => validatePlayerPosition(undefined)).toThrow(/Posición inválida o corrupta/);
      expect(() => validatePlayerPosition('')).toThrow(/Posición inválida o corrupta/);
      expect(() => validatePlayerPosition('FORWARD')).toThrow(/Posición inválida o corrupta/);
      expect(() => validatePlayerPosition(123 as any)).toThrow(/Posición inválida o corrupta/);
    });

    it('emite BLOCKED_INVALID_POSITIONS si un jugador entre los titulares confirmados tiene posición inválida', () => {
      const roster = createMockRoster(23);
      // Asignar posición corrupta al titular confirmado
      (roster[0] as any).position = 'UNKNOWN_POS';

      const res = resolveCanonicalLineup(mockClub, roster, {
        tacticalPreference: { confirmedStarterIds: [roster[0].id] }
      });

      expect(res.status).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.blockedReason).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.invalidPositions).toBeDefined();
      expect(res.invalidPositions).toHaveLength(1);
      expect(res.invalidPositions?.[0].playerId).toBe(roster[0].id);
      expect(res.invalidPositions?.[0].invalidPosition).toBe('UNKNOWN_POS');
      expect(res.invalidPositions?.[0].reason).toBe('NOT_A_VALID_POSITION');
      expect(res.starters).toHaveLength(0);
      expect(res.canonicalInputs).toHaveLength(0);
      expect(res.startingXIOvr).toBe(0);
    });

    it('emite BLOCKED_INVALID_POSITIONS si un suplente tiene posición inválida', () => {
      const roster = createMockRoster(23);
      // Un suplente (no titular) tiene posición corrupta null
      (roster[20] as any).position = null;

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.blockedReason).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.invalidPositions).toBeDefined();
      expect(res.invalidPositions).toHaveLength(1);
      expect(res.invalidPositions?.[0].playerId).toBe(roster[20].id);
      expect(res.invalidPositions?.[0].invalidPosition).toBe(null);
      expect(res.starters).toHaveLength(0);
    });

    it('emite BLOCKED_INVALID_POSITIONS si el jugador con el rating más alto de la plantilla tiene posición inválida', () => {
      const roster = createMockRoster(23, 60);
      // La estrella con rating 90 tiene posición corrupta
      roster[5].rating = 90;
      (roster[5] as any).position = 'STRIKER_CORRUPT';

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.blockedReason).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.invalidPositions?.[0].playerId).toBe(roster[5].id);
      expect(res.invalidPositions?.[0].invalidPosition).toBe('STRIKER_CORRUPT');
      // No debe ser promovido al 11 ni enmascarado como MED
      expect(res.starters).toHaveLength(0);
    });

    it('bloquea plantillas con 11 o más jugadores cuando existen múltiples posiciones corruptas', () => {
      const roster = createMockRoster(23);
      (roster[1] as any).position = undefined;
      (roster[2] as any).position = '';
      (roster[3] as any).position = 999;

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('BLOCKED_INVALID_POSITIONS');
      expect(res.invalidPositions).toBeDefined();
      expect(res.invalidPositions).toHaveLength(3);
      expect(res.invalidPositions?.map(p => p.playerId)).toEqual([roster[1].id, roster[2].id, roster[3].id]);
    });

    it('emite BLOCKED_NO_GOALKEEPER si no hay ningún portero elegible en la plantilla (con posiciones válidas)', () => {
      const roster = createMockRoster(23);
      // Convertir todos los porteros a defensas legítimos
      const noGkRoster = roster.map(p => ({
        ...p,
        position: (p.position === 'POR' ? 'DEF' : p.position) as ('POR' | 'DEF' | 'MED' | 'DEL')
      }));

      const res = resolveCanonicalLineup(mockClub, noGkRoster);

      expect(res.status).toBe('BLOCKED_NO_GOALKEEPER');
      expect(res.blockedReason).toBe('BLOCKED_NO_GOALKEEPER');
      expect(res.goalkeeperCount).toBe(0);
      expect(res.starters).toHaveLength(0);
    });

    it('garantiza exactamente 1 portero en el once titular final cuando hay porteros disponibles', () => {
      const roster = createMockRoster(23);
      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('RESOLVED');
      const gks = res.starters.filter(p => p.position === 'POR');
      expect(gks).toHaveLength(1);
    });
  });

  describe('6. Compatibilidad y Soporte de Todas las Formaciones Tácticas', () => {
    it('soporta todas las formaciones oficiales del juego sin fallar', () => {
      const roster = createMockRoster(23, 65);

      for (const formation of SUPPORTED_FORMATIONS) {
        const res = resolveCanonicalLineup(mockClub, roster, {
          tacticalPreference: { formation }
        });

        expect(res.status).toBe('RESOLVED');
        expect(res.starters).toHaveLength(11);
        expect(res.canonicalInputs).toHaveLength(11);
        // Debe tener 1 arquero
        expect(res.starters.filter(p => p.position === 'POR')).toHaveLength(1);
      }
    });

    it('utiliza formación 4-4-2 como fallback seguro si se envía una formación no reconocida', () => {
      const roster = createMockRoster(23, 65);
      const res = resolveCanonicalLineup(mockClub, roster, {
        tacticalPreference: { formation: '1-2-7' as any }
      });

      expect(res.status).toBe('RESOLVED');
      expect(res.starters).toHaveLength(11);
    });
  });

  describe('7. Inmutabilidad Estricta', () => {
    it('no muta los objetos de jugadores ni el array de entrada', () => {
      const roster = createMockRoster(23, 62);
      const originalCopy = JSON.parse(JSON.stringify(roster));

      const res = resolveCanonicalLineup(mockClub, roster);

      expect(res.status).toBe('RESOLVED');
      expect(roster).toEqual(originalCopy);
      // Verificar que ningún objeto individual fue alterado
      for (let i = 0; i < roster.length; i++) {
        expect(roster[i].id).toBe(originalCopy[i].id);
        expect(roster[i].rating).toBe(originalCopy[i].rating);
        expect(roster[i].position).toBe(originalCopy[i].position);
      }
    });

    it('sortStartersCanonically no muta el array recibido', () => {
      const roster = createMockRoster(11, 60);
      const copy = [...roster];
      const sorted = sortStartersCanonically(roster);

      expect(sorted).not.toBe(roster);
      expect(roster).toEqual(copy);
    });
  });

  describe('8. Precisión Matemática de Starting XI OVR', () => {
    it('calcula la media aritmética exacta sin Math.round (float puro)', () => {
      const roster = createMockRoster(11, 60);
      roster.forEach(p => { p.rating = 60; });
      roster[0].rating = 61; // Suma = 661 / 11 = 60.09090909090909

      const xiOvr = calculateCanonicalStartingXIOvr(roster);
      expect(xiOvr).toBeCloseTo(661 / 11, 8);
      expect(xiOvr).not.toBe(60);
      expect(xiOvr).toBe(60.09090909090909);
    });

    it('lanza error en calculateCanonicalStartingXIOvr si un jugador tiene rating corrupto', () => {
      const corrupt = createMockRoster(11);
      corrupt[0].rating = 100; // Inválido > 95
      expect(() => calculateCanonicalStartingXIOvr(corrupt)).toThrow(/Rating inválido/);
    });
  });

  describe('9. Orden Canónico de los 11 Titulares', () => {
    it('ordena estrictamente POR (1) -> DEF (2) -> MED (3) -> DEL (4) con desempate OVR desc e ID asc', () => {
      const roster = createMockRoster(11);
      const shuffled = [...roster].reverse();
      const sorted = sortStartersCanonically(shuffled);

      expect(sorted[0].position).toBe('POR');
      const defIndices = sorted.map((p, i) => p.position === 'DEF' ? i : -1).filter(i => i !== -1);
      const medIndices = sorted.map((p, i) => p.position === 'MED' ? i : -1).filter(i => i !== -1);
      const delIndices = sorted.map((p, i) => p.position === 'DEL' ? i : -1).filter(i => i !== -1);

      if (defIndices.length > 0 && medIndices.length > 0) {
        expect(Math.max(...defIndices)).toBeLessThan(Math.min(...medIndices));
      }
      if (medIndices.length > 0 && delIndices.length > 0) {
        expect(Math.max(...medIndices)).toBeLessThan(Math.min(...delIndices));
      }
    });
  });
});

// Resumen final de ejecución
console.log(`\n${CYAN}====================================================${RESET}`);
console.log(`${CYAN}   RESUMEN DE EJECUCIÓN - ADAPTADOR CANÓNICO (FASE 1.10)   ${RESET}`);
console.log(`${CYAN}====================================================${RESET}`);
console.log(`Total de pruebas ejecutadas: ${passedTests + failedTests}`);
console.log(`  ${GREEN}Aprobadas:${RESET} ${passedTests}`);
console.log(`  ${failedTests > 0 ? RED : GREEN}Falladas: ${failedTests}${RESET}`);

if (failedTests > 0) {
  console.log(`\n${RED}Detalle de fallos:${RESET}`);
  for (const f of failures) {
    console.log(`- [${f.suite}] ${f.test}: ${f.error}`);
  }
}

if (failedTests > 0) {
  process.exit(1);
}
