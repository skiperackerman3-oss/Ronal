import { ClubProfile, ScheduledMatch } from '../types';
import { getItemForCurrentSave } from '../utils/saveManager';
import {
  LEAGUE_ECONOMIES,
  parseCapacity,
  parseFormattedCurrency,
  getTierBudgetLimits,
  applyProgressiveAntiInflationTax,
  calculateClubFinancials,
  calculateClubBaselineProjection
} from '../utils/finance';
import { getClubFacilityData, formatMoneyAmount } from '../utils/clubService';

export interface FinancialLogEntry {
  id: string;
  round: number;
  date: string;
  type: 'income' | 'expense';
  category: 'Taquilla' | 'Concesiones' | 'TV y Sponsors' | 'Bono Partido' | 'Salarios Plantilla' | 'Salarios Staff' | 'Operación Estadio' | 'Logística Viaje' | 'Traspaso' | 'Instalaciones' | 'Premios de competición';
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

  matchResult?: { homeScore: number; awayScore: number };

  // Formatted
  netBalanceFormatted: string;
  newTreasuryFormatted: string;

  // Detailed Log Items
  logItems: { description: string; amountUSD: number; isIncome: boolean }[];
}

export function calculateRoundFinances(
  club: ClubProfile,
  round: number,
  date: string,
  currentTreasuryUSD: number,
  nextMatch?: ScheduledMatch,
  matchResult?: { homeScore: number; awayScore: number },
  customTicketPriceUSD?: number
): RoundFinancialSummary {
  const leagueConfig = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  const capacity = parseCapacity(club.stadiumCapacity);
  const facilities = getClubFacilityData(club);

  // Economic Tier Multiplier
  const tierCostMult =
    leagueConfig.tierLevel === 'elite' ? 120 :
    leagueConfig.tierLevel === 'high' ? 25 :
    leagueConfig.tierLevel === 'mid_international' ? 6 :
    leagueConfig.tierLevel === 'central_america_top' ? 0.40 :
    leagueConfig.tierLevel === 'central_america_mid' ? 0.18 : 0.06;

  // Determine opponent and home/away status
  let isHomeMatch = false;
  let opponentName = 'Fecha Libre';
  let isDerbyOrPlayoff = false;

  if (nextMatch) {
    if (nextMatch.homeTeam.id === club.id) {
      isHomeMatch = true;
      opponentName = nextMatch.awayTeam.name;
    } else if (nextMatch.awayTeam.id === club.id) {
      isHomeMatch = false;
      opponentName = nextMatch.homeTeam.name;
    }

    // Identify derby rivalry or high-profile match (adds attendance boost)
    const clubNameLower = club.name.toLowerCase();
    const oppNameLower = opponentName.toLowerCase();
    if (
      (clubNameLower.includes('crema') && oppNameLower.includes('rojo')) ||
      (clubNameLower.includes('rojo') && oppNameLower.includes('crema')) ||
      (clubNameLower.includes('morado') && oppNameLower.includes('manudo')) ||
      (clubNameLower.includes('manudo') && oppNameLower.includes('morado')) ||
      (clubNameLower.includes('olimp') && oppNameLower.includes('motagua')) ||
      (clubNameLower.includes('motagua') && oppNameLower.includes('olimp')) ||
      (clubNameLower.includes('águila') && oppNameLower.includes('fas')) ||
      (clubNameLower.includes('fas') && oppNameLower.includes('águila')) ||
      (clubNameLower.includes('américa') && oppNameLower.includes('chivas')) ||
      (clubNameLower.includes('chivas') && oppNameLower.includes('américa')) ||
      (clubNameLower.includes('madrid') && oppNameLower.includes('barcelona')) ||
      (clubNameLower.includes('barcelona') && oppNameLower.includes('madrid')) ||
      (clubNameLower.includes('boca') && oppNameLower.includes('river')) ||
      (clubNameLower.includes('river') && oppNameLower.includes('boca'))
    ) {
      isDerbyOrPlayoff = true;
    }
  }

  // Attendance & Ticket Sales
  const defaultTicket = (leagueConfig.ticketPriceRangeUSD.min + leagueConfig.ticketPriceRangeUSD.max) / 2;
  const ticketPrice = customTicketPriceUSD || Math.round(defaultTicket * 100) / 100;
  
  // Base attendance calculation
  let baseRate = leagueConfig.averageAttendanceRate;
  const ratingDelta = (club.rating - 60) * 0.006;
  const marketingDelta = (facilities.marketing.level - 1) * 0.015;
  const derbyMultiplier = isDerbyOrPlayoff ? 1.6 : 1.0;

  let attendanceRate = (baseRate + ratingDelta + marketingDelta) * derbyMultiplier;
  attendanceRate = Math.min(0.92, Math.max(0.06, attendanceRate));

  const attendance = isHomeMatch ? Math.min(capacity, Math.round(capacity * attendanceRate)) : 0;
  const attendancePct = isHomeMatch ? Math.round((attendance / Math.max(1, capacity)) * 100) : 0;

  // Determine if it's the first match of the month (Day 1 to 7)
  const dayMatch = date.match(/^(\d{2})\s/);
  const dayOfMonth = dayMatch ? parseInt(dayMatch[1], 10) : 0;
  const isFirstMatchOfMonth = (dayOfMonth >= 1 && dayOfMonth <= 7) || round === 1;

  // Calculate master club financial baseline to ensure 100% math parity using sustainable baseline projection
  const masterFinancials = calculateClubBaselineProjection(club);

  // 1. INCOMES
  let gateReceiptsUSD = 0;
  let concessionsUSD = 0;

  const homeMatchesCount = leagueConfig.tierLevel === 'elite' ? 19 : leagueConfig.tierLevel === 'high' ? 17 : 14;

  if (isHomeMatch) {
    const baseGatePerMatch = masterFinancials.matchdayUSD / Math.max(1, homeMatchesCount);
    const attendanceRatio = Math.min(1.2, Math.max(0.6, attendance / Math.max(1, capacity)));
    gateReceiptsUSD = Math.round(baseGatePerMatch * attendanceRatio);

    const baseMerchPerMatch = masterFinancials.commercialMerchUSD / Math.max(1, homeMatchesCount);
    concessionsUSD = Math.round(baseMerchPerMatch * attendanceRatio);
  }

  // TV Rights & Active Sponsors Payout (Paid Monthly)
  const monthlyBroadcastingAndCommercial = Math.round((masterFinancials.tvRightsUSD + masterFinancials.sponsorshipsUSD) / 12);
  const tvSponsorPayoutUSD = isFirstMatchOfMonth ? monthlyBroadcastingAndCommercial : 0;

  // Match Performance Bonus
  let matchBonusUSD = 0;
  if (matchResult && matchResult.homeScore !== undefined) {
    const userIsHome = nextMatch?.homeTeam.id === club.id;
    const userGoals = userIsHome ? matchResult.homeScore : matchResult.awayScore;
    const oppGoals = userIsHome ? matchResult.awayScore : matchResult.homeScore;

    const baseWinBonus = Math.round(250 * tierCostMult + (isDerbyOrPlayoff ? 200 : 0));
    if (userGoals > oppGoals) {
      matchBonusUSD = baseWinBonus;
    } else if (userGoals === oppGoals) {
      matchBonusUSD = Math.round(baseWinBonus * 0.35);
    }
  }

  const totalIncomeUSD = gateReceiptsUSD + concessionsUSD + tvSponsorPayoutUSD + matchBonusUSD;

  // 2. EXPENSES
  // Monthly squad wage and payroll breakdown
  const payrollDetails: PayrollDetail[] = [];
  if (club.players && club.players.length > 0) {
    club.players.forEach((p) => {
      let parsed = parseFormattedCurrency(p.wageFormatted);
      if (parsed <= 0) {
        parsed = Math.round((p.rating * 150) * (p.age > 30 ? 1.1 : 0.9));
      }
      payrollDetails.push({
        playerId: p.id,
        playerName: p.name,
        wageUSD: parsed
      });
    });
  }

  const monthlySquadWageUSD = Math.round(masterFinancials.playerWagesUSD / 12);
  const monthlyStaffWageUSD = Math.round(masterFinancials.staffWagesUSD / 12);
  const monthlyAmortizationAndTaxUSD = Math.round((masterFinancials.transferAmortizationUSD + masterFinancials.taxAndSocialChargesUSD + masterFinancials.commercialOperationsUSD + masterFinancials.academyUSD) / 12);

  const squadWagesUSD = isFirstMatchOfMonth ? monthlySquadWageUSD : 0;
  const staffWagesUSD = isFirstMatchOfMonth ? monthlyStaffWageUSD : 0;
  const monthlyOverheadExpensesUSD = isFirstMatchOfMonth ? monthlyAmortizationAndTaxUSD : 0;

  // Per-match operating costs (Stadium staging vs Away travel)
  const stadiumOperationsUSD = isHomeMatch ? Math.round(masterFinancials.stadiumMaintenanceUSD / Math.max(1, homeMatchesCount)) : 0;
  const travelLogisticsUSD = !isHomeMatch ? Math.round(masterFinancials.travelLogisticsUSD / Math.max(1, homeMatchesCount)) : 0;

  const totalExpensesUSD = squadWagesUSD + staffWagesUSD + monthlyOverheadExpensesUSD + stadiumOperationsUSD + travelLogisticsUSD;

  // NET BALANCE BEFORE REGULATORY STABILIZATION
  const netBalanceUSD = totalIncomeUSD - totalExpensesUSD;
  const rawTreasuryUSD = Math.max(-1000000, currentTreasuryUSD + netBalanceUSD);

  // Apply Tier-Based Anti-Inflation Stabilization
  const tierLimits = getTierBudgetLimits(club.leagueId);
  const stabilization = applyProgressiveAntiInflationTax(rawTreasuryUSD, tierLimits);
  const newTreasuryUSD = stabilization.finalTreasuryUSD;

  // Formatted values
  const netBalanceFormatted = `${netBalanceUSD >= 0 ? '+' : ''}${formatMoneyAmount(netBalanceUSD, club.leagueId)}`;
  const newTreasuryFormatted = formatMoneyAmount(newTreasuryUSD, club.leagueId);

  // Generate Log Items
  const logItems: { description: string; amountUSD: number; isIncome: boolean }[] = [];

  if (isHomeMatch && gateReceiptsUSD > 0) {
    logItems.push({
      description: `🎟️ Taquilla vs ${opponentName} (${attendance.toLocaleString()} espectadores - ${attendancePct}% aforo)`,
      amountUSD: gateReceiptsUSD,
      isIncome: true
    });
    if (concessionsUSD > 0) {
      logItems.push({
        description: `🍿 Alimentos, Bebidas y Tienda Oficial`,
        amountUSD: concessionsUSD,
        isIncome: true
      });
    }
  }

  if (tvSponsorPayoutUSD > 0) {
    logItems.push({
      description: `📺 Cuota de TV y Patrocinios Comerciales (Abono Mensual)`,
      amountUSD: tvSponsorPayoutUSD,
      isIncome: true
    });
  }

  if (matchBonusUSD > 0) {
    logItems.push({
      description: `🏆 Bonificación por Resultado vs ${opponentName}`,
      amountUSD: matchBonusUSD,
      isIncome: true
    });
  }

  if (squadWagesUSD > 0) {
    logItems.push({
      description: `👥 Nómina Salarial de Futbolistas (Pago Mensual)`,
      amountUSD: squadWagesUSD,
      isIncome: false
    });
  }

  if (staffWagesUSD > 0) {
    logItems.push({
      description: `📋 Nómina de Cuerpo Técnico y Personal (Pago Mensual)`,
      amountUSD: staffWagesUSD,
      isIncome: false
    });
  }

  if (monthlyAmortizationAndTaxUSD > 0) {
    logItems.push({
      description: `🏛️ Amortización de Traspasos, Impuestos y Operación Comercial (Mensual)`,
      amountUSD: monthlyAmortizationAndTaxUSD,
      isIncome: false
    });
  }

  if (isHomeMatch) {
    logItems.push({
      description: `🏟️ Operación de Estadio, Impuestos Municipales y Seguridad en ${club.stadium}`,
      amountUSD: stadiumOperationsUSD,
      isIncome: false
    });
  } else {
    logItems.push({
      description: `✈️ Traslado, Hotel y Logística de Visitante vs ${opponentName}`,
      amountUSD: travelLogisticsUSD,
      isIncome: false
    });
  }

  if (stabilization.taxDeductedUSD > 0) {
    logItems.push({
      description: `🏛️ ${stabilization.reason || 'Regulación Anti-Inflación y Fideicomiso de Reserva'}`,
      amountUSD: stabilization.taxDeductedUSD,
      isIncome: false
    });
  }

  return {
    round,
    date,
    opponentName,
    isHomeMatch,
    attendance,
    capacity,
    attendancePct,
    ticketPriceUSD: ticketPrice,

    gateReceiptsUSD,
    concessionsUSD,
    tvSponsorPayoutUSD,
    matchBonusUSD,
    totalIncomeUSD,

    squadWagesUSD,
    staffWagesUSD,
    stadiumOperationsUSD,
    travelLogisticsUSD,
    totalExpensesUSD,
    payrollDetails: isFirstMatchOfMonth ? payrollDetails : undefined,

    netBalanceUSD,
    previousTreasuryUSD: currentTreasuryUSD,
    newTreasuryUSD,

    matchResult,

    netBalanceFormatted,
    newTreasuryFormatted,

    logItems
  };
}
