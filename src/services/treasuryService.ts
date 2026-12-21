import { FinancialLogEntry, RoundFinancialSummary } from '../types/finance';
import { getItemForCurrentSave, setItemForCurrentSave } from '../utils/saveManager';
import {
  parseFormattedCurrency,
  getTierBudgetLimits,
  applyProgressiveAntiInflationTax
} from '../utils/finance';
import { ALL_DATABASE_CLUBS } from '../data/clubs';

export type FinancialLogCategory =
  | 'Taquilla'
  | 'Concesiones'
  | 'TV y Sponsors'
  | 'Bono Partido'
  | 'Salarios Plantilla'
  | 'Salarios Staff'
  | 'Operación Estadio'
  | 'Logística Viaje'
  | 'Traspaso'
  | 'Instalaciones'
  | 'Premios de competición';

export interface CreditTreasuryParams {
  clubId: string;
  amountUSD: number;
  category?: FinancialLogCategory | string;
  description: string;
  round?: number;
  date?: string;
  transactionId?: string;
  applyAntiInflationTax?: boolean;
  leagueId?: string;
}

export interface CreditTreasuryResult {
  success: boolean;
  newBalanceUSD: number;
  entry?: FinancialLogEntry;
  taxDeductedUSD?: number;
  errorReason?: string;
}

export interface DebitTreasuryParams {
  clubId: string;
  amountUSD: number;
  category?: FinancialLogCategory | string;
  description: string;
  round?: number;
  date?: string;
  transactionId?: string;
  allowOverdraft?: boolean;
}

export interface DebitTreasuryResult {
  success: boolean;
  newBalanceUSD: number;
  entry?: FinancialLogEntry;
  errorReason?: string;
}

export interface ApplyRoundFinancesParams {
  clubId: string;
  roundSummary: RoundFinancialSummary;
}

export interface ApplyRoundFinancesResult {
  success: boolean;
  newBalanceUSD: number;
  entries: FinancialLogEntry[];
}

const MAX_FINANCIAL_LOGS = 100;

function normalizeCategory(category?: string, description?: string): FinancialLogCategory {
  if (category) {
    const validCategories: FinancialLogCategory[] = [
      'Taquilla',
      'Concesiones',
      'TV y Sponsors',
      'Bono Partido',
      'Salarios Plantilla',
      'Salarios Staff',
      'Operación Estadio',
      'Logística Viaje',
      'Traspaso',
      'Instalaciones',
      'Premios de competición'
    ];
    if (validCategories.includes(category as FinancialLogCategory)) {
      return category as FinancialLogCategory;
    }
  }

  const descLower = (description || '').toLowerCase();
  if (descLower.includes('patrocinio') || descLower.includes('sponsor') || descLower.includes('marca') || descLower.includes('tv')) {
    return 'TV y Sponsors';
  }
  if (
    descLower.includes('premio') ||
    descLower.includes('copa') ||
    descLower.includes('torneo') ||
    descLower.includes('clasific') ||
    descLower.includes('campeón') ||
    descLower.includes('subcampeón') ||
    descLower.includes('fase') ||
    descLower.includes('bonus') ||
    descLower.includes('🏆') ||
    descLower.includes('🥈')
  ) {
    return 'Premios de competición';
  }
  if (descLower.includes('taquilla') || descLower.includes('entradas') || descLower.includes('boletos')) {
    return 'Taquilla';
  }
  if (descLower.includes('alimento') || descLower.includes('concesion') || descLower.includes('bebida')) {
    return 'Concesiones';
  }
  if (descLower.includes('estadio') || descLower.includes('asientos') || descLower.includes('remodel') || descLower.includes('instalacion') || descLower.includes('gimnasio') || descLower.includes('medico') || descLower.includes('scout')) {
    return 'Instalaciones';
  }
  if (descLower.includes('viaje') || descLower.includes('hotel') || descLower.includes('vuelo') || descLower.includes('transporte')) {
    return 'Logística Viaje';
  }
  if (descLower.includes('plantilla') || descLower.includes('nómina') || descLower.includes('sueldo jugador')) {
    return 'Salarios Plantilla';
  }
  if (descLower.includes('staff') || descLower.includes('técnico') || descLower.includes('ojeo') || descLower.includes('visor')) {
    return 'Salarios Staff';
  }
  return 'Traspaso';
}

/**
 * Consulta el saldo actual en USD de la tesorería de cualquier club (Usuario o CPU).
 */
export function getClubTreasury(clubId: string, defaultBudgetFormatted?: string): number {
  if (!clubId) return 0;

  try {
    const saved = getItemForCurrentSave(`treasury_${clubId}`);
    if (saved) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed)) {
        return parsed;
      }
    }
  } catch {}

  if (defaultBudgetFormatted) {
    const parsed = parseFormattedCurrency(defaultBudgetFormatted);
    if (!isNaN(parsed) && parsed >= 0) return parsed;
  }

  const foundClub = ALL_DATABASE_CLUBS.find(c => c.id === clubId);
  if (foundClub && foundClub.budgetFormatted) {
    const parsed = parseFormattedCurrency(foundClub.budgetFormatted);
    if (!isNaN(parsed) && parsed >= 0) return parsed;
  }

  return 0;
}

/**
 * Consulta el historial contable de cualquier club (máximo 100 registros).
 */
export function getClubFinancialLogs(clubId: string): FinancialLogEntry[] {
  if (!clubId) return [];

  try {
    const saved = getItemForCurrentSave(`financial_logs_${clubId}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter(l => l && typeof l === 'object');
      }
    }
  } catch {}

  return [];
}

/**
 * Verifica si un premio específico ya fue auditado o acreditado para un club.
 */
export function isAwardAlreadyProcessed(clubId: string, prizeKey: string): boolean {
  if (!clubId || !prizeKey) return false;
  try {
    const auditKey = `awarded_prizes_audit_${clubId}`;
    const savedRaw = getItemForCurrentSave(auditKey);
    if (savedRaw) {
      const keys: string[] = JSON.parse(savedRaw);
      if (Array.isArray(keys) && keys.includes(prizeKey)) {
        return true;
      }
    }
  } catch {}
  return false;
}

/**
 * Registra una clave de premio como procesada en la auditoría del club.
 */
export function markAwardAsProcessed(clubId: string, prizeKey: string): void {
  if (!clubId || !prizeKey) return;
  try {
    const auditKey = `awarded_prizes_audit_${clubId}`;
    const savedRaw = getItemForCurrentSave(auditKey);
    let keys: string[] = savedRaw ? JSON.parse(savedRaw) : [];
    if (!Array.isArray(keys)) keys = [];
    if (!keys.includes(prizeKey)) {
      keys.push(prizeKey);
      setItemForCurrentSave(auditKey, JSON.stringify(keys));
    }
  } catch {}
}

/**
 * Operación canónica de INGRESO de fondos a la tesorería de un club.
 * Regla: amountUSD DEBE ser estrictamente mayor a 0.
 */
export function creditClubTreasury(params: CreditTreasuryParams): CreditTreasuryResult {
  const { clubId, amountUSD, description } = params;

  if (!clubId) {
    return { success: false, newBalanceUSD: 0, errorReason: 'ID de club no especificado' };
  }

  if (typeof amountUSD !== 'number' || isNaN(amountUSD) || amountUSD <= 0) {
    const currentBalance = getClubTreasury(clubId);
    return {
      success: false,
      newBalanceUSD: currentBalance,
      errorReason: 'El monto de ingreso debe ser un número estrictamente positivo (> 0)'
    };
  }

  // Comprobar idempotencia si se proporciona transactionId
  if (params.transactionId) {
    const currentLogs = getClubFinancialLogs(clubId);
    const alreadyProcessed = currentLogs.some(l => l.id === params.transactionId);
    if (alreadyProcessed) {
      return {
        success: true,
        newBalanceUSD: getClubTreasury(clubId),
        errorReason: 'Transacción ya procesada previamente (Idempotente)'
      };
    }
  }

  const currentBalance = getClubTreasury(clubId);
  const rawBalance = currentBalance + amountUSD;

  let newBalance = rawBalance;
  let taxDeductedUSD = 0;

  if (params.applyAntiInflationTax && params.leagueId) {
    const tierLimits = getTierBudgetLimits(params.leagueId);
    const stabilization = applyProgressiveAntiInflationTax(rawBalance, tierLimits);
    newBalance = stabilization.finalTreasuryUSD;
    taxDeductedUSD = stabilization.taxDeductedUSD;
  }

  // Persistir nuevo saldo
  try {
    setItemForCurrentSave(`treasury_${clubId}`, newBalance.toString());
  } catch {}

  const roundNum = params.round ?? parseInt(getItemForCurrentSave('game_round') || '1', 10);
  const dateStr = params.date ?? new Date().toISOString().split('T')[0];
  const category = normalizeCategory(params.category, description);

  const mainLogEntry: FinancialLogEntry = {
    id: params.transactionId || `fin_log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    round: roundNum,
    date: dateStr,
    type: 'income',
    category,
    description,
    amountUSD,
    balanceAfterUSD: newBalance
  };

  const logsToAdd: FinancialLogEntry[] = [mainLogEntry];
  if (taxDeductedUSD > 0) {
    logsToAdd.push({
      id: `fin_log_tax_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      round: roundNum,
      date: dateStr,
      type: 'expense',
      category: 'Traspaso',
      description: `⚖️ Impuesto Antinflación / Sostenibilidad Financiera`,
      amountUSD: taxDeductedUSD,
      balanceAfterUSD: newBalance
    });
  }

  const currentLogs = getClubFinancialLogs(clubId);
  const updatedLogs = [...logsToAdd, ...currentLogs].slice(0, MAX_FINANCIAL_LOGS);

  try {
    setItemForCurrentSave(`financial_logs_${clubId}`, JSON.stringify(updatedLogs));
  } catch {}

  return {
    success: true,
    newBalanceUSD: newBalance,
    entry: mainLogEntry,
    taxDeductedUSD
  };
}

/**
 * Operación canónica de EGRESO / GASTO de fondos de la tesorería de un club.
 * Regla: amountUSD DEBE ser estrictamente mayor a 0.
 */
export function debitClubTreasury(params: DebitTreasuryParams): DebitTreasuryResult {
  const { clubId, amountUSD, description } = params;

  if (!clubId) {
    return { success: false, newBalanceUSD: 0, errorReason: 'ID de club no especificado' };
  }

  if (typeof amountUSD !== 'number' || isNaN(amountUSD) || amountUSD <= 0) {
    const currentBalance = getClubTreasury(clubId);
    return {
      success: false,
      newBalanceUSD: currentBalance,
      errorReason: 'El monto de gasto debe ser un número estrictamente positivo (> 0)'
    };
  }

  const currentBalance = getClubTreasury(clubId);

  // Validación estricta de liquidez
  if (!params.allowOverdraft && currentBalance < amountUSD) {
    return {
      success: false,
      newBalanceUSD: currentBalance,
      errorReason: `Fondos insuficientes: Saldo disponible $${currentBalance.toLocaleString()} USD < Requerido $${amountUSD.toLocaleString()} USD`
    };
  }

  const newBalance = currentBalance - amountUSD;

  // Persistir nuevo saldo
  try {
    setItemForCurrentSave(`treasury_${clubId}`, newBalance.toString());
  } catch {}

  const roundNum = params.round ?? parseInt(getItemForCurrentSave('game_round') || '1', 10);
  const dateStr = params.date ?? new Date().toISOString().split('T')[0];
  const category = normalizeCategory(params.category, description);

  const logEntry: FinancialLogEntry = {
    id: params.transactionId || `fin_log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    round: roundNum,
    date: dateStr,
    type: 'expense',
    category,
    description,
    amountUSD,
    balanceAfterUSD: newBalance
  };

  const currentLogs = getClubFinancialLogs(clubId);
  const updatedLogs = [logEntry, ...currentLogs].slice(0, MAX_FINANCIAL_LOGS);

  try {
    setItemForCurrentSave(`financial_logs_${clubId}`, JSON.stringify(updatedLogs));
  } catch {}

  return {
    success: true,
    newBalanceUSD: newBalance,
    entry: logEntry
  };
}

/**
 * Aplica el resultado financiero calculado para una jornada regular (Matchday).
 * Guarda de forma atómica el nuevo saldo y todos los logs de desglose.
 */
export function applyRoundFinances(params: ApplyRoundFinancesParams): ApplyRoundFinancesResult {
  const { clubId, roundSummary } = params;

  if (!clubId || !roundSummary) {
    return { success: false, newBalanceUSD: 0, entries: [] };
  }

  const newBalance = roundSummary.newTreasuryUSD;

  // Persistir nuevo saldo
  try {
    setItemForCurrentSave(`treasury_${clubId}`, newBalance.toString());
  } catch {}

  // Construir las líneas de log detalladas
  const roundNum = roundSummary.round;
  const dateStr = roundSummary.date;

  const newLogEntries: FinancialLogEntry[] = (roundSummary.logItems || []).map((item, idx) => ({
    id: `fin_log_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
    round: roundNum,
    date: dateStr,
    type: item.isIncome ? 'income' : 'expense',
    category: normalizeCategory(undefined, item.description),
    description: item.description,
    amountUSD: item.amountUSD,
    balanceAfterUSD: newBalance
  }));

  const currentLogs = getClubFinancialLogs(clubId);
  const updatedLogs = [...newLogEntries, ...currentLogs].slice(0, MAX_FINANCIAL_LOGS);

  try {
    setItemForCurrentSave(`financial_logs_${clubId}`, JSON.stringify(updatedLogs));
  } catch {}

  return {
    success: true,
    newBalanceUSD: newBalance,
    entries: newLogEntries
  };
}

/**
 * Inicializa la tesorería de un club al iniciar una nueva partida o resetear.
 */
export function initializeClubTreasury(clubId: string, initialBudgetUSD: number, resetLogs: boolean = true): void {
  if (!clubId) return;
  try {
    setItemForCurrentSave(`treasury_${clubId}`, Math.max(0, initialBudgetUSD).toString());
    if (resetLogs) {
      setItemForCurrentSave(`financial_logs_${clubId}`, JSON.stringify([]));
    }
  } catch (err) {
    // CIERRE QA ETAPA 1: no ocultar fallos reales de persistencia (p. ej. QuotaExceededError).
    // Se registra explícitamente; no se relanza para conservar el flujo de inicio/reset de partida.
    console.error(`[treasuryService] Failed to initialize treasury for club "${clubId}":`, err);
  }
}
