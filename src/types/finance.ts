import { RecordedMatchResult } from './index';

export interface FinancialLogEntry {
  id: string;
  round: number;
  date: string;
  type: 'income' | 'expense';
  category:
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
  description: string;
  amountUSD: number;
  balanceAfterUSD: number;
}

export interface PayrollDetail {
  playerId: string;
  playerName: string;
  wageUSD: number;
}

export interface RoundFinancialSummary {
  round: number;
  date: string;
  opponentName: string;
  isHomeMatch: boolean;
  attendance: number;
  capacity: number;
  attendancePct: number;
  ticketPriceUSD: number;

  // Incomes
  gateReceiptsUSD: number;
  concessionsUSD: number;
  tvSponsorPayoutUSD: number;
  matchBonusUSD: number;
  totalIncomeUSD: number;

  // Expenses
  squadWagesUSD: number;
  staffWagesUSD: number;
  stadiumOperationsUSD: number;
  travelLogisticsUSD: number;
  totalExpensesUSD: number;
  payrollDetails?: PayrollDetail[];

  // Balance
  netBalanceUSD: number;
  previousTreasuryUSD: number;
  newTreasuryUSD: number;

  matchResult?: RecordedMatchResult;

  // Formatted
  netBalanceFormatted: string;
  newTreasuryFormatted: string;

  // Detailed Log Items
  logItems: { description: string; amountUSD: number; isIncome: boolean }[];
}
