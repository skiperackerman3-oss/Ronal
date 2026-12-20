import { ClubProfile } from '../types';
import { getItemForCurrentSave } from './saveManager';

export interface LeagueEconomyConfig {
  leagueId: string;
  countryName: string;
  countryFlag: string;
  currencyName: string;
  currencyCode: string;
  currencySymbol: string;
  exchangeRateToUSD: number; // e.g. 7.8 GTQ per 1 USD
  tierLevel: 'elite' | 'high' | 'mid_international' | 'central_america_top' | 'central_america_mid' | 'semipro';
  tvRightsRange: { min: number; max: number }; // Annual TV revenue range in USD
  ticketPriceRangeUSD: { min: number; max: number }; // Average ticket price in USD
  averageAttendanceRate: number; // 0.35 to 0.85
  sponsorMultiplier: number;
  salaryCapShareLimit: number; // 0.70 (70% max on wages)
}

export const CENTRAL_AMERICAN_LEAGUES = ['guatemala', 'elsalvador', 'costarica', 'honduras', 'panama', 'nicaragua', 'belize'];

export function isCentralAmericanLeague(leagueId: string): boolean {
  return CENTRAL_AMERICAN_LEAGUES.includes(leagueId?.toLowerCase());
}

export const registry: { getCompleteRoster?: (club: ClubProfile) => any[]; allClubs?: ClubProfile[] } = {};

// Currency format helper adapting to global Euro standard
export function formatMoneyAmount(amountUSD: number, _leagueId?: string): string {
  const currencySymbol = '€';

  if (Math.abs(amountUSD) >= 1_000_000_000) {
    return `${currencySymbol}${(amountUSD / 1_000_000_000).toFixed(1)}B`;
  }
  if (Math.abs(amountUSD) >= 1_000_000) {
    return `${currencySymbol}${(amountUSD / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(amountUSD) >= 1_000) {
    return `${currencySymbol}${(amountUSD / 1_000).toFixed(0)}K`;
  }
  return `${currencySymbol}${amountUSD}`;
}

export const LEAGUE_ECONOMIES: Record<string, LeagueEconomyConfig> = {
  guatemala: {
    leagueId: 'guatemala',
    countryName: 'Guatemala',
    countryFlag: '🇬🇹',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_mid',
    tvRightsRange: { min: 60000, max: 240000 },
    ticketPriceRangeUSD: { min: 2.0, max: 4.5 },
    averageAttendanceRate: 0.15,
    sponsorMultiplier: 0.65,
    salaryCapShareLimit: 0.75
  },
  costarica: {
    leagueId: 'costarica',
    countryName: 'Costa Rica',
    countryFlag: '🇨🇷',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_top',
    tvRightsRange: { min: 70000, max: 280000 },
    ticketPriceRangeUSD: { min: 3.0, max: 6.5 },
    averageAttendanceRate: 0.22,
    sponsorMultiplier: 0.70,
    salaryCapShareLimit: 0.72
  },
  honduras: {
    leagueId: 'honduras',
    countryName: 'Honduras',
    countryFlag: '🇭🇳',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_mid',
    tvRightsRange: { min: 80000, max: 260000 },
    ticketPriceRangeUSD: { min: 2.0, max: 5.0 },
    averageAttendanceRate: 0.18,
    sponsorMultiplier: 0.65,
    salaryCapShareLimit: 0.75
  },
  elsalvador: {
    leagueId: 'elsalvador',
    countryName: 'El Salvador',
    countryFlag: '🇸🇻',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_mid',
    tvRightsRange: { min: 35000, max: 140000 },
    ticketPriceRangeUSD: { min: 2.0, max: 4.5 },
    averageAttendanceRate: 0.16,
    sponsorMultiplier: 0.60,
    salaryCapShareLimit: 0.75
  },
  panama: {
    leagueId: 'panama',
    countryName: 'Panamá',
    countryFlag: '🇵🇦',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_mid',
    tvRightsRange: { min: 30000, max: 110000 },
    ticketPriceRangeUSD: { min: 2.0, max: 4.5 },
    averageAttendanceRate: 0.12,
    sponsorMultiplier: 0.40,
    salaryCapShareLimit: 0.75
  },
  nicaragua: {
    leagueId: 'nicaragua',
    countryName: 'Nicaragua',
    countryFlag: '🇳🇮',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'central_america_mid',
    tvRightsRange: { min: 15000, max: 65000 },
    ticketPriceRangeUSD: { min: 1.5, max: 3.5 },
    averageAttendanceRate: 0.12,
    sponsorMultiplier: 0.35,
    salaryCapShareLimit: 0.75
  },
  belize: {
    leagueId: 'belize',
    countryName: 'Belice',
    countryFlag: '🇧🇿',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'semipro',
    tvRightsRange: { min: 2500, max: 9000 },
    ticketPriceRangeUSD: { min: 1.5, max: 3.0 },
    averageAttendanceRate: 0.10,
    sponsorMultiplier: 0.15,
    salaryCapShareLimit: 0.80
  },
  mexico: {
    leagueId: 'mexico',
    countryName: 'México',
    countryFlag: '🇲🇽',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'high',
    tvRightsRange: { min: 8000000, max: 24000000 },
    ticketPriceRangeUSD: { min: 18, max: 55 },
    averageAttendanceRate: 0.58,
    sponsorMultiplier: 1.2,
    salaryCapShareLimit: 0.70
  },
  usa: {
    leagueId: 'usa',
    countryName: 'Estados Unidos',
    countryFlag: '🇺🇸',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'high',
    tvRightsRange: { min: 9000000, max: 22000000 },
    ticketPriceRangeUSD: { min: 35, max: 110 },
    averageAttendanceRate: 0.72,
    sponsorMultiplier: 1.3,
    salaryCapShareLimit: 0.65
  },
  canada: {
    leagueId: 'canada',
    countryName: 'Canadá',
    countryFlag: '🇨🇦',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'mid_international',
    tvRightsRange: { min: 450000, max: 1200000 },
    ticketPriceRangeUSD: { min: 18, max: 40 },
    averageAttendanceRate: 0.32,
    sponsorMultiplier: 0.50,
    salaryCapShareLimit: 0.70
  },
  argentina: {
    leagueId: 'argentina',
    countryName: 'Argentina',
    countryFlag: '🇦🇷',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'mid_international',
    tvRightsRange: { min: 3500000, max: 16000000 },
    ticketPriceRangeUSD: { min: 12, max: 40 },
    averageAttendanceRate: 0.62,
    sponsorMultiplier: 1.0,
    salaryCapShareLimit: 0.70
  },
  spain: {
    leagueId: 'spain',
    countryName: 'España',
    countryFlag: '🇪🇸',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'elite',
    tvRightsRange: { min: 38000000, max: 165000000 },
    ticketPriceRangeUSD: { min: 35, max: 140 },
    averageAttendanceRate: 0.75,
    sponsorMultiplier: 1.2,
    salaryCapShareLimit: 0.70
  },
  england: {
    leagueId: 'england',
    countryName: 'Inglaterra',
    countryFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'elite',
    tvRightsRange: { min: 65000000, max: 190000000 },
    ticketPriceRangeUSD: { min: 45, max: 160 },
    averageAttendanceRate: 0.92,
    sponsorMultiplier: 1.5,
    salaryCapShareLimit: 0.70
  },
  italy: {
    leagueId: 'italy',
    countryName: 'Italia',
    countryFlag: '🇮🇹',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'elite',
    tvRightsRange: { min: 30000000, max: 120000000 },
    ticketPriceRangeUSD: { min: 30, max: 110 },
    averageAttendanceRate: 0.68,
    sponsorMultiplier: 1.0,
    salaryCapShareLimit: 0.70
  },
  germany: {
    leagueId: 'germany',
    countryName: 'Alemania',
    countryFlag: '🇩🇪',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'elite',
    tvRightsRange: { min: 35000000, max: 135000000 },
    ticketPriceRangeUSD: { min: 32, max: 100 },
    averageAttendanceRate: 0.88,
    sponsorMultiplier: 1.1,
    salaryCapShareLimit: 0.70
  },
  france: {
    leagueId: 'france',
    countryName: 'Francia',
    countryFlag: '🇫🇷',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'elite',
    tvRightsRange: { min: 25000000, max: 110000000 },
    ticketPriceRangeUSD: { min: 28, max: 95 },
    averageAttendanceRate: 0.65,
    sponsorMultiplier: 0.9,
    salaryCapShareLimit: 0.70
  },
  brazil: {
    leagueId: 'brazil',
    countryName: 'Brasil',
    countryFlag: '🇧🇷',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'high',
    tvRightsRange: { min: 8000000, max: 28000000 },
    ticketPriceRangeUSD: { min: 14, max: 45 },
    averageAttendanceRate: 0.55,
    sponsorMultiplier: 1.2,
    salaryCapShareLimit: 0.70
  },
  colombia: {
    leagueId: 'colombia',
    countryName: 'Colombia',
    countryFlag: '🇨🇴',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'mid_international',
    tvRightsRange: { min: 800000, max: 3200000 },
    ticketPriceRangeUSD: { min: 6, max: 20 },
    averageAttendanceRate: 0.38,
    sponsorMultiplier: 0.6,
    salaryCapShareLimit: 0.75
  },
  chile: {
    leagueId: 'chile',
    countryName: 'Chile',
    countryFlag: '🇨🇱',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'mid_international',
    tvRightsRange: { min: 900000, max: 3500000 },
    ticketPriceRangeUSD: { min: 8, max: 25 },
    averageAttendanceRate: 0.40,
    sponsorMultiplier: 0.6,
    salaryCapShareLimit: 0.75
  },
  uruguay: {
    leagueId: 'uruguay',
    countryName: 'Uruguay',
    countryFlag: '🇺🇾',
    currencyName: 'Euro',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRateToUSD: 1.0,
    tierLevel: 'mid_international',
    tvRightsRange: { min: 600000, max: 2800000 },
    ticketPriceRangeUSD: { min: 7, max: 22 },
    averageAttendanceRate: 0.30,
    sponsorMultiplier: 0.5,
    salaryCapShareLimit: 0.75
  }
};

export interface ClubFinancialStatement {
  clubId: string;
  clubName: string;
  country: string;
  currencyCode: string;
  currencySymbol: string;
  exchangeRate: number;
  
  // Annual Revenue in USD
  tvRightsUSD: number;
  matchdayUSD: number;
  sponsorshipsUSD: number;
  commercialMerchUSD: number;
  competitionPrizesUSD: number;
  copaCentroamericanaPrizesUSD: number;
  otherInternationalPrizesUSD: number;
  nationalPrizesUSD: number;
  transferRevenueUSD: number;
  totalRevenueUSD: number;

  // Annual Expenses in USD
  playerWagesUSD: number;
  transferAmortizationUSD: number;
  taxAndSocialChargesUSD: number;
  commercialOperationsUSD: number;
  staffWagesUSD: number;
  stadiumMaintenanceUSD: number;
  travelLogisticsUSD: number;
  academyUSD: number;
  transferExpenseUSD: number;
  totalExpensesUSD: number;

  // Net Balance
  netOperatingIncomeUSD: number;
  treasuryBalanceUSD: number;
  wageShareOfRevenuePct: number;
  isCompliantWithFFP: boolean;

  // Extra Real-time parameters
  squadValueUSD: number;
  marketValueUSD: number;
  playerCount: number;

  // Local currency formatted strings
  totalRevenueLocalFormatted: string;
  totalExpensesLocalFormatted: string;
  treasuryLocalFormatted: string;
}

// Parse string numbers like "$ 3,200,000" or "$ 38k / mes" or "$ 1.2M" or "$ 560k/s" or "€ 390.000"
export function parseFormattedCurrency(str: string): number {
  if (!str) return 0;

  const isNegative = str.includes('-');
  const isWeekly = /\/(?:s|sem|semana|w|week)\b/i.test(str);
  let amount = 0;

  // Check for suffixes like 'b', 'm', 'k'
  const bMatch = str.match(/([0-9]+(?:[.,][0-9]+)?)\s*b(?:\/|\s|$)/i);
  const mMatch = str.match(/([0-9]+(?:[.,][0-9]+)?)\s*m(?:\/|\s|$)/i);
  const kMatch = str.match(/([0-9]+(?:[.,][0-9]+)?)\s*k(?:\/|\s|$)/i);

  if (bMatch) {
    amount = Math.round(parseFloat(bMatch[1].replace(',', '.')) * 1000000000);
  } else if (mMatch) {
    amount = Math.round(parseFloat(mMatch[1].replace(',', '.')) * 1000000);
  } else if (kMatch) {
    amount = Math.round(parseFloat(kMatch[1].replace(',', '.')) * 1000);
  } else {
    const numStr = str.replace(/[^0-9.,]/g, '').trim();
    if (!numStr) return 0;

    let normalizedStr = numStr;
    const hasDot = numStr.includes('.');
    const hasComma = numStr.includes(',');

    if (hasDot && hasComma) {
      const lastDot = numStr.lastIndexOf('.');
      const lastComma = numStr.lastIndexOf(',');
      if (lastComma > lastDot) {
        normalizedStr = numStr.replace(/\./g, '').replace(',', '.');
      } else {
        normalizedStr = numStr.replace(/,/g, '');
      }
    } else if (hasDot) {
      const dotParts = numStr.split('.');
      if (dotParts.length > 2) {
        normalizedStr = numStr.replace(/\./g, '');
      } else if (dotParts.length === 2) {
        if (dotParts[1].length === 3) {
          normalizedStr = numStr.replace(/\./g, '');
        } else {
          normalizedStr = numStr;
        }
      }
    } else if (hasComma) {
      const commaParts = numStr.split(',');
      if (commaParts.length > 2) {
        normalizedStr = numStr.replace(/,/g, '');
      } else if (commaParts.length === 2) {
        if (commaParts[1].length === 3) {
          normalizedStr = numStr.replace(/,/g, '');
        } else {
          normalizedStr = numStr.replace(',', '.');
        }
      }
    }

    amount = Math.round(parseFloat(normalizedStr) || 0);
  }

  // If weekly wage was passed, convert to monthly equivalent (4.33 weeks per month)
  if (isWeekly) {
    amount = Math.round(amount * 4.33);
  }

  return isNegative ? -amount : amount;
}

export function parseCapacity(capacityStr: string): number {
  if (!capacityStr) return 5000;
  const match = capacityStr.match(/([0-9,]+)/);
  if (!match) return 5000;
  return parseInt(match[1].replace(/,/g, ''), 10) || 5000;
}

export function formatEUR(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0
  }).format(amount);
}

export function formatUSD(amount: number): string {
  return formatEUR(amount);
}

export function formatLocal(amountUSD: number, _config?: LeagueEconomyConfig): string {
  return formatEUR(amountUSD);
}

export function calculateClubBaselineProjection(club: ClubProfile) {
  const config = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  
  // Dynamic Roster Check (Real Squad and Wages)
  let rosterPlayers = club.players || [];
  try {
    const savedStr = getItemForCurrentSave(`roster_${club.id}`);
    if (savedStr) {
      const parsed = JSON.parse(savedStr);
      if (Array.isArray(parsed) && parsed.length > 0) {
        rosterPlayers = parsed;
      }
    }
  } catch {}

  // Fallback to complete roster if not saved yet to prevent undercounting
  if (rosterPlayers.length < 15 && registry.getCompleteRoster) {
    try {
      rosterPlayers = registry.getCompleteRoster(club);
    } catch {}
  }

  const squadValueUSD = rosterPlayers.reduce((acc, p) => {
    const parsed = parseFormattedCurrency(p.valueFormatted);
    return acc + (parsed > 0 ? parsed : 0);
  }, 0);

  let monthlyWageUSD = 0;
  if (rosterPlayers && rosterPlayers.length > 0) {
    monthlyWageUSD = rosterPlayers.reduce((sum, p) => {
      const parsed = parseFormattedCurrency(p.wageFormatted);
      return sum + (parsed > 0 ? parsed : 0);
    }, 0);
  }
  if (monthlyWageUSD <= 0) {
    monthlyWageUSD = parseFormattedCurrency(club.wageBudgetFormatted);
  }
  
  const annualWageUSD = Math.max(1, monthlyWageUSD * 12);

  // Dynamic treasury balance check
  let treasuryUSD = parseFormattedCurrency(club.budgetFormatted);
  try {
    const savedTreasury = getItemForCurrentSave(`treasury_${club.id}`);
    if (savedTreasury) {
      const parsed = parseInt(savedTreasury, 10);
      if (!isNaN(parsed)) {
        treasuryUSD = parsed;
      }
    }
  } catch {}

  const tierMinRevenueUSD = 
    config.tierLevel === 'elite' ? 60000000 :
    config.tierLevel === 'high' ? 18000000 :
    config.tierLevel === 'mid_international' ? 3000000 :
    config.tierLevel === 'central_america_top' ? 450000 :
    config.tierLevel === 'central_america_mid' ? 220000 : 70000;

  const wageDrivenRevenueUSD = Math.round(annualWageUSD / 0.55);
  const baselineRevenueUSD = Math.max(tierMinRevenueUSD, wageDrivenRevenueUSD, Math.round(treasuryUSD * 1.35));
  
  // Baseline Revenue Breakdown:
  const tvRightsUSD = Math.round(baselineRevenueUSD * 0.44); // 44% TV Rights
  const matchdayUSD = Math.round(baselineRevenueUSD * 0.20); // 20% Matchday
  const commercialMerchUSD = Math.round(baselineRevenueUSD * 0.06); // 6% Merch & Store
  
  let sponsorshipsUSD = Math.round(baselineRevenueUSD * 0.30); // 30% Sponsorships default
  try {
    const savedSponsors = getItemForCurrentSave(`sponsorships_${club.id}`);
    if (savedSponsors) {
      const parsed = JSON.parse(savedSponsors);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const activeSum = parsed
          .filter((c: any) => c.status === 'active')
          .reduce((sum: number, c: any) => sum + (c.annualPayoutUSD || 0), 0);
        if (activeSum > 0) {
          sponsorshipsUSD = activeSum;
        }
      }
    }
  } catch {}

  const playerWagesUSD = annualWageUSD;
  const staffWagesUSD = Math.round(baselineRevenueUSD * 0.05);
  const stadiumMaintenanceUSD = Math.round(baselineRevenueUSD * 0.04);
  const travelLogisticsUSD = Math.round(baselineRevenueUSD * 0.035);
  const commercialOperationsUSD = Math.round(baselineRevenueUSD * 0.035);
  const taxAndSocialChargesUSD = Math.round(baselineRevenueUSD * 0.05);
  const transferAmortizationUSD = Math.round(baselineRevenueUSD * 0.04);
  const academyUSD = Math.round(baselineRevenueUSD * 0.05);

  return {
    tvRightsUSD,
    matchdayUSD,
    sponsorshipsUSD,
    commercialMerchUSD,
    playerWagesUSD,
    staffWagesUSD,
    stadiumMaintenanceUSD,
    travelLogisticsUSD,
    commercialOperationsUSD,
    taxAndSocialChargesUSD,
    transferAmortizationUSD,
    academyUSD,
    squadValueUSD,
    treasuryUSD
  };
}

export function isCopaCentroamericanaTeam(club: ClubProfile): boolean {
  if (!club) return false;
  const ccaClubIds = [
    'alajuelense', 'cremas', 'marathon', 'alianza', 'firpo',
    'saprissa', 'antigua', 'olimpia', 'aguila', 'cai',
    'herediano', 'motagua', 'tauro', 'diriangen', 'san_francisco',
    'real_esteli', 'guanacasteca', 'rojos', 'managua', 'real_espana'
  ];
  if (ccaClubIds.some(hint => club.id.includes(hint))) return true;
  
  const searchStr = (club.id + ' ' + club.name + ' ' + (club.realReferenceHint || '') + ' ' + (club.alias || '')).toLowerCase();
  const keywords = [
    'alajuelense', 'saprissa', 'herediano', 'guanacasteca', 'manudos', 'morados', 'florenses',
    'cremas', 'comunicaciones', 'rojos', 'municipal', 'antigua', 'coloniales',
    'olimpia', 'motagua', 'marathon', 'real espana', 'verdolagas',
    'alianza', 'aguila', 'firpo', 'albos', 'pamperos',
    'tauro', 'cai', 'san francisco', 'vikingos', 'monjes',
    'real esteli', 'diriangen', 'managua', 'tren del norte', 'caciques', 'leones azules'
  ];
  return keywords.some(kw => searchStr.includes(kw));
}

function getClubParticipatingTournamentPrizes(club: ClubProfile): number {
  let totalPrizesUSD = 0;

  // 1. Domestic Cup (all clubs play in their national cup)
  let domesticCupQualifyUSD = 2000;
  if (['costarica', 'mexico', 'usa', 'argentina', 'spain'].includes(club.leagueId || '')) {
    domesticCupQualifyUSD = 20000;
  } else if (['guatemala', 'honduras', 'elsalvador', 'panama', 'nicaragua', 'canada'].includes(club.leagueId || '')) {
    domesticCupQualifyUSD = 8000;
  }
  totalPrizesUSD += domesticCupQualifyUSD;

  // 2. Copa Centroamericana
  const isCcaParticipant = isCopaCentroamericanaTeam(club);

  if (isCcaParticipant) {
    // Participation in Copa Centroamericana group stage gives $160,000 USD
    totalPrizesUSD += 160000;
  }

  // 3. CONCACAF Champions Cup
  const cccClubIds = [
    'alajuelense', 'herediano', 'cremas', 'olimpia', 'real_esteli', 'saprissa',
    'columbus_crew', 'inter_miami', 'america', 'cavalier',
    'tigres', 'monterrey', 'pachuca', 'chivas', 'toluca',
    'lafc', 'cincinnati', 'houston', 'nashville', 'st_louis', 'orlando', 'philadelphia',
    'vancouver', 'forge', 'robinhood', 'moca'
  ];
  const isCccParticipant = cccClubIds.some(id => club.id.includes(id)) || club.id === 'cremas' || club.id === 'saprissa' || club.id === 'alajuelense' || club.id === 'olimpia' || club.id === 'herediano';
  if (isCccParticipant) {
    totalPrizesUSD += 120000; // $120,000 USD participation
  }

  // 4. Leagues Cup (all Mexican & MLS clubs play in Leagues Cup)
  if (club.leagueId === 'mexico' || club.leagueId === 'usa') {
    totalPrizesUSD += 60000; // $60,000 USD participation
  }

  // 5. Copa Libertadores
  const libClubIds = [
    'river_plate', 'boca_juniors', 'flamengo', 'palmeiras', 'sao_paulo', 'fluminense',
    'atletico_mineiro', 'gremio', 'penarol', 'nacional', 'ldu_quito', 'independiente_del_valle',
    'colo_colo', 'millonarios', 'junior', 'universitario'
  ];
  const isLibParticipant = libClubIds.some(id => club.id.includes(id)) || club.id === 'river_plate' || club.id === 'boca_juniors';
  if (isLibParticipant) {
    totalPrizesUSD += 350000; // $350,000 USD
  }

  // 6. Copa Sudamericana
  const sudClubIds = [
    'racing', 'independiente', 'san_lorenzo', 'estudiantes', 'lanus', 'defensa_y_justicia',
    'athletico_paranaense', 'internacional', 'corinthians', 'fortaleza', 'cruzeiro',
    'medellin', 'america_de_cali', 'catolica', 'sporting_cristal'
  ];
  const isSudParticipant = sudClubIds.some(id => club.id.includes(id));
  if (isSudParticipant) {
    totalPrizesUSD += 150000; // $150,000 USD
  }

  // 7. UEFA Champions League
  const uclClubIds = [
    'real_madrid', 'man_city', 'juventus', 'dortmund', 'barcelona', 'bayern', 'arsenal', 'psg',
    'atletico_madrid', 'liverpool', 'inter_milan', 'benfica', 'sevilla', 'chelsea', 'ac_milan', 'ajax'
  ];
  const isUclParticipant = uclClubIds.some(id => club.id.includes(id));
  if (isUclParticipant) {
    totalPrizesUSD += 2500000; // $2,500,000 USD
  }

  // 8. UEFA Europa League
  const uelClubIds = [
    'man_united', 'tottenham', 'roma', 'lazio', 'real_sociedad', 'athletic_bilbao',
    'eintracht_frankfurt', 'hoffenheim', 'nice', 'lyon', 'porto', 'sporting_lisbon'
  ];
  const isUelParticipant = uelClubIds.some(id => club.id.includes(id));
  if (isUelParticipant) {
    totalPrizesUSD += 700000; // $700,000 USD
  }

  // 9. FIFA Club World Cup
  const cwcClubIds = [
    'real_madrid', 'chelsea', 'man_city', 'bayern', 'psg', 'inter_milan', 'porto', 'benfica',
    'palmeiras', 'flamengo', 'fluminense', 'river_plate', 'boca_juniors',
    'monterrey', 'seattle_sounders', 'leon', 'pachuca',
    'al_hilal', 'al_ahly', 'wydad', 'esperance', 'mamelodi', 'urawa', 'al_ain', 'auckland'
  ];
  const isCwcParticipant = cwcClubIds.some(id => club.id.includes(id)) || club.id === 'real_madrid' || club.id === 'man_city' || club.id === 'bayern' || club.id === 'boca_juniors' || club.id === 'river_plate';
  if (isCwcParticipant) {
    totalPrizesUSD += 2000000; // $2,000,000 USD
  }

  return totalPrizesUSD;
}

export function classifyFinancialLogPrize(log: { category?: string; description?: string }): 'copa_centroamericana' | 'other_international' | 'national_cup' {
  const desc = (log.description || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  
  if (
    desc.includes('copa centroamericana') ||
    desc.includes('centroamericana') ||
    desc.includes('cca') ||
    desc.includes('copa_centroamericana')
  ) {
    return 'copa_centroamericana';
  }

  if (
    desc.includes('concacaf champions') ||
    desc.includes('champions cup') ||
    desc.includes('ccc') ||
    desc.includes('leagues cup') ||
    desc.includes('copa libertadores') ||
    desc.includes('libertadores') ||
    desc.includes('mundial de clubes') ||
    desc.includes('continental') ||
    desc.includes('internacional')
  ) {
    return 'other_international';
  }

  return 'national_cup';
}

export function calculateClubFinancials(club: ClubProfile): ClubFinancialStatement {
  const config = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  
  // Dynamic Roster Check (Real Squad and Wages)
  let rosterPlayers = club.players || [];
  try {
    const savedStr = getItemForCurrentSave(`roster_${club.id}`);
    if (savedStr) {
      const parsed = JSON.parse(savedStr);
      if (Array.isArray(parsed) && parsed.length > 0) {
        rosterPlayers = parsed;
      }
    }
  } catch {}

  // Fallback to complete roster if not saved yet to prevent 6-player roster undercounting
  if (rosterPlayers.length < 15 && registry.getCompleteRoster) {
    try {
      rosterPlayers = registry.getCompleteRoster(club);
    } catch {}
  }

  const squadValueUSD = rosterPlayers.reduce((acc, p) => {
    const parsed = parseFormattedCurrency(p.valueFormatted);
    return acc + (parsed > 0 ? parsed : 0);
  }, 0);

  // Dynamic treasury balance check
  let treasuryUSD = parseFormattedCurrency(club.budgetFormatted);
  try {
    const savedTreasury = getItemForCurrentSave(`treasury_${club.id}`);
    if (savedTreasury) {
      const parsed = parseInt(savedTreasury, 10);
      if (!isNaN(parsed)) {
        treasuryUSD = parsed;
      }
    }
  } catch {}

  const base = calculateClubBaselineProjection(club);

  // Initialize with baseline values for realistic annual picture for all clubs
  let tvRightsUSD = base.tvRightsUSD;
  let matchdayUSD = base.matchdayUSD;
  let sponsorshipsUSD = base.sponsorshipsUSD;
  let commercialMerchUSD = base.commercialMerchUSD;

  // Competition prizes are derived strictly from real transactions logged in game (zero baseline, no fixed estimates)
  let copaCentroamericanaPrizesUSD = 0;
  let otherInternationalPrizesUSD = 0;
  let nationalPrizesUSD = 0;
  let competitionPrizesUSD = 0;

  // Transfer revenue and expenses start strictly at 0 to contain only in-game used transactions
  let transferRevenueUSD = 0;
  let transferExpenseUSD = 0;

  // Expenses initialized with clean baseline values
  let playerWagesUSD = base.playerWagesUSD; // Real squad annual wages
  let staffWagesUSD = base.staffWagesUSD;
  let stadiumMaintenanceUSD = base.stadiumMaintenanceUSD;
  let travelLogisticsUSD = base.travelLogisticsUSD;
  let commercialOperationsUSD = base.commercialOperationsUSD;
  let taxAndSocialChargesUSD = base.taxAndSocialChargesUSD;
  let transferAmortizationUSD = base.transferAmortizationUSD;
  let academyUSD = base.academyUSD;

  // READ STRICTLY ONLY THE REAL FINANCIAL LOGS SAVED IN THE GAME TO ACCUMULATE DYNAMIC VALUES (TRANSFERS AND REAL PRIZES)
  try {
    const logsStr = getItemForCurrentSave(`financial_logs_${club.id}`);
    if (logsStr) {
      const logs = JSON.parse(logsStr);
      if (Array.isArray(logs)) {
        logs.forEach((l: any) => {
          const amount = l.amountUSD || 0;
          const category = l.category;
          const desc = (l.description || '').toLowerCase();
          
          const normDesc = desc.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          
          if (normDesc.includes('audit. correccion') || normDesc.includes('audit')) {
            if (category !== 'Premios de competición' && category !== 'Bono Partido') {
              return;
            }
          }

          if (l.type === 'income') {
            if (category === 'Traspaso') {
              transferRevenueUSD += amount;
            } else if (category === 'Bono Partido' || category === 'Premios de competición') {
              const prizeType = classifyFinancialLogPrize(l);
              if (prizeType === 'copa_centroamericana') {
                copaCentroamericanaPrizesUSD += amount;
              } else if (prizeType === 'other_international') {
                otherInternationalPrizesUSD += amount;
              } else {
                nationalPrizesUSD += amount;
              }
            }
          } else if (l.type === 'expense') {
            if (category === 'Traspaso') {
              transferExpenseUSD += amount;
            }
          }
        });
      }
    }
  } catch {}

  competitionPrizesUSD = copaCentroamericanaPrizesUSD + otherInternationalPrizesUSD + nationalPrizesUSD;

  const totalRevenueUSD = tvRightsUSD + matchdayUSD + sponsorshipsUSD + commercialMerchUSD + competitionPrizesUSD + transferRevenueUSD;
  const totalExpensesUSD = playerWagesUSD + staffWagesUSD + stadiumMaintenanceUSD + travelLogisticsUSD + commercialOperationsUSD + taxAndSocialChargesUSD + transferAmortizationUSD + academyUSD + transferExpenseUSD;
  const netOperatingIncomeUSD = totalRevenueUSD - totalExpensesUSD;

  const wageShareOfRevenuePct = totalRevenueUSD > 0 ? Math.round((playerWagesUSD / totalRevenueUSD) * 100) : 0;
  const isCompliantWithFFP = totalRevenueUSD > 0 ? wageShareOfRevenuePct <= (config.salaryCapShareLimit * 100) : true;

  const marketValueUSD = Math.max(squadValueUSD, Math.round(totalRevenueUSD * 4.2));

  return {
    clubId: club.id,
    clubName: club.name,
    country: club.country,
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRate: 1.0,
    tvRightsUSD,
    matchdayUSD,
    sponsorshipsUSD,
    commercialMerchUSD,
    competitionPrizesUSD,
    copaCentroamericanaPrizesUSD,
    otherInternationalPrizesUSD,
    nationalPrizesUSD,
    transferRevenueUSD,
    totalRevenueUSD,
    playerWagesUSD,
    transferAmortizationUSD,
    taxAndSocialChargesUSD,
    commercialOperationsUSD,
    staffWagesUSD,
    stadiumMaintenanceUSD,
    travelLogisticsUSD,
    academyUSD,
    transferExpenseUSD,
    totalExpensesUSD,
    netOperatingIncomeUSD,
    treasuryBalanceUSD: treasuryUSD,
    wageShareOfRevenuePct,
    isCompliantWithFFP,
    squadValueUSD,
    marketValueUSD,
    playerCount: rosterPlayers.length,
    totalRevenueLocalFormatted: formatEUR(totalRevenueUSD),
    totalExpensesLocalFormatted: formatEUR(totalExpensesUSD),
    treasuryLocalFormatted: formatEUR(treasuryUSD)
  };
}

// ---------------------------------------------------------------------------
// GLOBAL BUDGET CAPS & ANTI-INFLATION REGULATORY ENGINE
// ---------------------------------------------------------------------------

export interface TierBudgetLimits {
  tierLevel: 'elite' | 'high' | 'mid_international' | 'central_america_top' | 'central_america_mid' | 'semipro';
  tierName: string;
  minStartingBudgetUSD: number;
  maxStartingBudgetUSD: number;
  hardCeilingTreasuryUSD: number;
  minSafetyReserveUSD: number;
  maxAnnualWageUSD: number;
  maxMonthlyWageUSD: number;
  maxTransferSpendSingleUSD: number;
  fairPlaySalaryCapSharePct: number;
}

export const TIER_BUDGET_CAPS: Record<string, TierBudgetLimits> = {
  elite: {
    tierLevel: 'elite',
    tierName: 'Tier 1: Élite Mundial (Top 5 UEFA)',
    minStartingBudgetUSD: 30000000,
    maxStartingBudgetUSD: 160000000,
    hardCeilingTreasuryUSD: 1000000000,
    minSafetyReserveUSD: 10000000,
    maxAnnualWageUSD: 480000000,
    maxMonthlyWageUSD: 40000000,
    maxTransferSpendSingleUSD: 120000000,
    fairPlaySalaryCapSharePct: 70
  },
  high: {
    tierLevel: 'high',
    tierName: 'Tier 2: Alta Competición Continental (Liga MX, MLS, Brasileirão)',
    minStartingBudgetUSD: 15000000,
    maxStartingBudgetUSD: 38000000,
    hardCeilingTreasuryUSD: 250000000,
    minSafetyReserveUSD: 3000000,
    maxAnnualWageUSD: 76000000,
    maxMonthlyWageUSD: 6400000,
    maxTransferSpendSingleUSD: 16000000,
    fairPlaySalaryCapSharePct: 70
  },
  mid_international: {
    tierLevel: 'mid_international',
    tierName: 'Tier 3: Ligas Medianas Internacionales (Argentina resto, Colombia, CPL)',
    minStartingBudgetUSD: 1200000,
    maxStartingBudgetUSD: 8000000,
    hardCeilingTreasuryUSD: 50000000,
    minSafetyReserveUSD: 300000,
    maxAnnualWageUSD: 18000000,
    maxMonthlyWageUSD: 1500000,
    maxTransferSpendSingleUSD: 4000000,
    fairPlaySalaryCapSharePct: 72
  },
  central_america_top: {
    tierLevel: 'central_america_top',
    tierName: 'Tier 4: Élite de Centroamérica (Saprissa, Alajuelense, Cremas, Rojos, Olimpia)',
    minStartingBudgetUSD: 250000,
    maxStartingBudgetUSD: 400000, // LÍMITE ESTRICTO: Ningún club centroamericano supera los 400 mil USD iniciales
    hardCeilingTreasuryUSD: 3000000,
    minSafetyReserveUSD: 40000,
    maxAnnualWageUSD: 360000,
    maxMonthlyWageUSD: 28000,
    maxTransferSpendSingleUSD: 200000,
    fairPlaySalaryCapSharePct: 72
  },
  central_america_mid: {
    tierLevel: 'central_america_mid',
    tierName: 'Tier 5: Centroamérica Media (Guatemala, El Salvador, Panamá, Nicaragua)',
    minStartingBudgetUSD: 85000,
    maxStartingBudgetUSD: 300000, // Máximo 300k para clubes medianos / tradicionales
    hardCeilingTreasuryUSD: 2000000,
    minSafetyReserveUSD: 20000,
    maxAnnualWageUSD: 220000,
    maxMonthlyWageUSD: 18000,
    maxTransferSpendSingleUSD: 120000,
    fairPlaySalaryCapSharePct: 75
  },
  semipro: {
    tierLevel: 'semipro',
    tierName: 'Tier 6: Semiprofesional (Belice Premier League, Caribe)',
    minStartingBudgetUSD: 25000,
    maxStartingBudgetUSD: 80000,
    hardCeilingTreasuryUSD: 600000,
    minSafetyReserveUSD: 6000,
    maxAnnualWageUSD: 55000,
    maxMonthlyWageUSD: 4600,
    maxTransferSpendSingleUSD: 20000,
    fairPlaySalaryCapSharePct: 80
  }
};

export function getTierBudgetLimits(tierOrLeagueId: string): TierBudgetLimits {
  if (TIER_BUDGET_CAPS[tierOrLeagueId]) {
    return TIER_BUDGET_CAPS[tierOrLeagueId];
  }
  const leagueConfig = LEAGUE_ECONOMIES[tierOrLeagueId];
  if (leagueConfig && TIER_BUDGET_CAPS[leagueConfig.tierLevel]) {
    return TIER_BUDGET_CAPS[leagueConfig.tierLevel];
  }
  return TIER_BUDGET_CAPS.central_america_mid;
}

export interface AntiInflationTaxResult {
  finalTreasuryUSD: number;
  taxDeductedUSD: number;
  reason?: string;
}

/**
 * Aplica retención fiscal progresiva sobre los excedentes que superen el techo del Tier
 * para evitar la inflación artificial y mantener la paridad económica.
 */
export function applyProgressiveAntiInflationTax(
  rawTreasuryUSD: number,
  tierLimits: TierBudgetLimits
): AntiInflationTaxResult {
  const ceiling = tierLimits.hardCeilingTreasuryUSD;
  if (rawTreasuryUSD <= ceiling) {
    return {
      finalTreasuryUSD: rawTreasuryUSD,
      taxDeductedUSD: 0
    };
  }

  const excess = rawTreasuryUSD - ceiling;
  const taxDeductedUSD = Math.round(excess * 0.85);
  const finalTreasuryUSD = rawTreasuryUSD - taxDeductedUSD;

  return {
    finalTreasuryUSD,
    taxDeductedUSD,
    reason: `Fondo de Regulación de Liquidez del Tier (${tierLimits.tierName}): Retención de exceso sobre tope`
  };
}

// ---------------------------------------------------------------------------
// ALGORITMO DE EQUILIBRIO ECONÓMICO CENTROAMERICANO (TOPE MÁXIMO 400k)
// ---------------------------------------------------------------------------

/**
 * Calcula el presupuesto inicial objetivo matemáticamente calibrado para cualquier club centroamericano.
 * Garantiza de forma estricta que NINGÚN club supere los 400 mil USD iniciales.
 */
export function calculateCentralAmericanTargetBudget(club: ClubProfile): number {
  const rating = club.rating || 58;
  const titles = club.titles || 0;
  const capacity = parseCapacity(club.stadiumCapacity);
  const leagueId = club.leagueId?.toLowerCase();

  // Caso especial Belice (Semiprofesional Tier 6)
  if (leagueId === 'belize') {
    const base = 35000 + Math.max(0, rating - 42) * 3500;
    const bonus = Math.min(15000, titles * 1500);
    return Math.min(80000, Math.round(base + bonus));
  }

  // Identificar si es gigante histórico / élite regional (Tier 4)
  const isEliteTier = ['saprissa', 'alajuelense', 'olimpia', 'motagua', 'cremas', 'rojos', 'herediano', 'alianza_fc', 'cd_fas', 'cd_aguila'].includes(club.id) || rating >= 64;

  if (isEliteTier) {
    // Élite de Centroamérica: Rango $320,000 - $395,000 USD (estrictamente < 400k)
    const base = 330000 + Math.max(0, rating - 63) * 12000;
    const titleBonus = Math.min(25000, titles * 800);
    const capacityBonus = Math.min(15000, Math.round((capacity / 25000) * 10000));
    const target = Math.round(base + titleBonus + capacityBonus);
    return Math.min(395000, Math.max(300000, target));
  }

  // Clubes Tradicionales / Medianos de Primera División (Rating 60-63)
  if (rating >= 60) {
    const base = 200000 + (rating - 60) * 22000;
    const titleBonus = Math.min(20000, titles * 1200);
    const capacityBonus = Math.min(15000, Math.round((capacity / 15000) * 8000));
    const target = Math.round(base + titleBonus + capacityBonus);
    return Math.min(290000, Math.max(180000, target));
  }

  // Clubes Regulares / Departamentales (Rating 54-59)
  if (rating >= 54) {
    const base = 100000 + (rating - 54) * 12000;
    const titleBonus = Math.min(12000, titles * 1500);
    const target = Math.round(base + titleBonus);
    return Math.min(175000, Math.max(90000, target));
  }

  // Clubes Menores o recién ascendidos (Rating < 54)
  const base = 75000 + Math.max(0, rating - 48) * 5000;
  return Math.min(110000, Math.max(60000, Math.round(base)));
}

/**
 * Recalibra y equilibra completamente la economía de un club centroamericano:
 * 1. Fija el presupuesto de arranque en el rango objetivo (<= 400k USD).
 * 2. Recalcula la nómina mensual y anual garantizando Fair Play Financiero (70-75% ingresos).
 */
export function recalculateCentralAmericanEquilibrium(club: ClubProfile): ClubProfile {
  if (!isCentralAmericanLeague(club.leagueId)) {
    return club;
  }

  const targetBudgetUSD = calculateCentralAmericanTargetBudget(club);
  const currentBudgetUSD = parseFormattedCurrency(club.budgetFormatted);

  // Si el presupuesto actual es 0, no existe o supera los 400k USD, aplicar presupuesto objetivo
  let finalBudgetUSD = targetBudgetUSD;
  if (currentBudgetUSD > 0 && currentBudgetUSD <= 400000) {
    // Si ya está en rango válido, respetar su valor pero asegurar techo
    finalBudgetUSD = Math.min(400000, currentBudgetUSD);
  }

  const budgetFormatted = `€ ${new Intl.NumberFormat('es-ES').format(finalBudgetUSD)}`;

  // Calibrar masa salarial mensual proporcional al tamaño y rating
  const rating = club.rating || 58;
  const isElite = ['saprissa', 'alajuelense', 'olimpia', 'motagua', 'cremas', 'rojos', 'herediano', 'alianza_fc', 'cd_fas', 'cd_aguila'].includes(club.id) || rating >= 64;
  
  let targetMonthlyWageUSD = 0;
  if (club.leagueId === 'belize') {
    targetMonthlyWageUSD = Math.round(2200 + Math.max(0, rating - 42) * 250);
  } else if (isElite) {
    targetMonthlyWageUSD = Math.round(22000 + (rating - 64) * 1200);
  } else if (rating >= 60) {
    targetMonthlyWageUSD = Math.round(13000 + (rating - 60) * 1100);
  } else {
    targetMonthlyWageUSD = Math.round(7000 + Math.max(0, rating - 52) * 800);
  }

  // Formato limpio de salario mensual
  const wageBudgetFormatted = `€ ${Math.round(targetMonthlyWageUSD / 1000)}k / mes`;

  return {
    ...club,
    budgetFormatted,
    wageBudgetFormatted
  };
}

/**
 * Ejecuta el algoritmo de equilibrio económico sobre todos los clubes.
 */
export function applyCentralAmericaEconomicEquilibrium(clubs: ClubProfile[]): ClubProfile[] {
  return clubs.map(club => recalculateCentralAmericanEquilibrium(club));
}

export interface ClubFinancialHealthAudit {
  clubId: string;
  clubName: string;
  country: string;
  leagueId: string;
  tierLevel: string;
  tierName: string;
  treasuryUSD: number;
  monthlyWageUSD: number;
  annualWageUSD: number;
  projectedRevenueUSD: number;
  wageSharePct: number;
  maxBudgetAllowedUSD: number;
  minSafetyReserveUSD: number;
  isCompliant: boolean;
  status: 'healthy' | 'warning' | 'capped' | 'critical';
  violations: string[];
  recommendations: string[];
  cappedTreasuryUSD: number;
  inflationRiskLevel: 'Bajo' | 'Moderado' | 'Alto' | 'Regulado';
}

/**
 * Validates a single club's financial health against league and tier ceilings.
 */
export function validateClubFinancialHealth(club: ClubProfile, dynamicTreasuryUSD?: number): ClubFinancialHealthAudit {
  const leagueConfig = LEAGUE_ECONOMIES[club.leagueId] || LEAGUE_ECONOMIES.guatemala;
  const limits = getTierBudgetLimits(leagueConfig.tierLevel);
  const treasuryUSD = dynamicTreasuryUSD !== undefined ? dynamicTreasuryUSD : parseFormattedCurrency(club.budgetFormatted);
  const monthlyWageUSD = parseFormattedCurrency(club.wageBudgetFormatted);
  const annualWageUSD = monthlyWageUSD * 12;

  const fin = calculateClubFinancials(club);
  const projectedRevenueUSD = fin.totalRevenueUSD;
  const wageSharePct = Math.round((annualWageUSD / Math.max(1, projectedRevenueUSD)) * 100);

  const violations: string[] = [];
  const recommendations: string[] = [];

  let status: 'healthy' | 'warning' | 'capped' | 'critical' = 'healthy';
  let inflationRiskLevel: 'Bajo' | 'Moderado' | 'Alto' | 'Regulado' = 'Bajo';
  let cappedTreasuryUSD = treasuryUSD;

  // 1. Check Strict Central America Initial Ceiling ($400k) & Tier Hard Ceiling
  if (isCentralAmericanLeague(club.leagueId) && treasuryUSD > 400000) {
    status = 'capped';
    inflationRiskLevel = 'Regulado';
    cappedTreasuryUSD = 400000;
    violations.push(`Supera el tope de presupuesto centroamericano ($${(treasuryUSD / 1000).toFixed(0)}k > máx $400k)`);
    recommendations.push(`Ajustar tesorería al techo normativo regional de $400,000 USD`);
  } else if (treasuryUSD > limits.hardCeilingTreasuryUSD) {
    status = 'capped';
    inflationRiskLevel = 'Regulado';
    cappedTreasuryUSD = limits.hardCeilingTreasuryUSD;
    violations.push(`Tesorería excede el límite del Tier ($${(treasuryUSD / 1000).toFixed(0)}k > máx $${(limits.hardCeilingTreasuryUSD / 1000).toFixed(0)}k)`);
    recommendations.push(`Aplicar retención fiscal y canalizar excedentes a fideicomiso de infraestructura`);
  } else if (treasuryUSD > limits.maxStartingBudgetUSD * 1.3) {
    status = 'warning';
    inflationRiskLevel = 'Alto';
    recommendations.push(`Crecimiento acelerado: vigilar próximas transferencias e ingresos`);
  }

  // 2. Check Bankruptcy Safety Floor
  if (treasuryUSD < limits.minSafetyReserveUSD) {
    status = 'critical';
    violations.push(`Fondo de caja por debajo del piso de seguridad mínimo ($${treasuryUSD} < $${limits.minSafetyReserveUSD})`);
    recommendations.push(`Inyectar liquidez de emergencia o recortar masa salarial urgentemente`);
  }

  // 3. Check Wage Cap & Fair Play Share
  if (wageSharePct > limits.fairPlaySalaryCapSharePct) {
    if (status !== 'critical') status = 'warning';
    violations.push(`Masa salarial (${wageSharePct}%) supera el tope del ${limits.fairPlaySalaryCapSharePct}% permitido`);
    recommendations.push(`Reestructurar contratos o ceder jugadores con salarios altos`);
  }

  if (monthlyWageUSD > limits.maxMonthlyWageUSD) {
    if (status !== 'critical') status = 'warning';
    violations.push(`Nómina mensual ($${monthlyWageUSD}/mes) excede el máximo permitido para este Tier ($${limits.maxMonthlyWageUSD}/mes)`);
  }

  const isCompliant = violations.length === 0;

  return {
    clubId: club.id,
    clubName: club.name,
    country: club.country,
    leagueId: club.leagueId,
    tierLevel: limits.tierLevel,
    tierName: limits.tierName,
    treasuryUSD,
    monthlyWageUSD,
    annualWageUSD,
    projectedRevenueUSD,
    wageSharePct,
    maxBudgetAllowedUSD: isCentralAmericanLeague(club.leagueId) ? 400000 : limits.hardCeilingTreasuryUSD,
    minSafetyReserveUSD: limits.minSafetyReserveUSD,
    isCompliant,
    status,
    violations,
    recommendations,
    cappedTreasuryUSD,
    inflationRiskLevel
  };
}

/**
 * Audits all clubs and applies economic normalization across the whole league ecosystem.
 */
export function auditAndCalibrateAllClubs(
  clubs: ClubProfile[],
  options: { autoFix?: boolean } = { autoFix: true }
): { auditedClubs: ClubProfile[]; totalAdjustments: number; auditReports: ClubFinancialHealthAudit[] } {
  let totalAdjustments = 0;
  const auditReports: ClubFinancialHealthAudit[] = [];

  const auditedClubs = clubs.map(club => {
    // Si es un club centroamericano, primero aplicar el equilibrio económico oficial
    const calibratedClub = (options.autoFix && isCentralAmericanLeague(club.leagueId)) 
      ? recalculateCentralAmericanEquilibrium(club) 
      : club;

    const report = validateClubFinancialHealth(calibratedClub);
    auditReports.push(report);

    if (!options.autoFix) {
      return club;
    }

    let modified = (calibratedClub !== club);
    let newBudgetFormatted = calibratedClub.budgetFormatted;
    let newWageFormatted = calibratedClub.wageBudgetFormatted;

    const limits = getTierBudgetLimits(club.leagueId);

    // 1. Cap treasury if inflated
    if (report.treasuryUSD > limits.hardCeilingTreasuryUSD || (isCentralAmericanLeague(club.leagueId) && report.treasuryUSD > 400000)) {
      modified = true;
      totalAdjustments++;
      const isEuro = ['spain', 'germany', 'italy', 'france'].includes(club.leagueId);
      const symbol = isEuro ? '€' : '$';
      const capped = isCentralAmericanLeague(club.leagueId) ? Math.min(400000, limits.hardCeilingTreasuryUSD) : limits.hardCeilingTreasuryUSD;
      if (capped >= 1000000) {
        newBudgetFormatted = `${symbol}${(capped / 1000000).toFixed(1)}M`;
      } else {
        newBudgetFormatted = `${symbol}${Math.round(capped / 1000)}k`;
      }
    }

    // 2. Adjust minimum safety reserve if below floor
    if (report.treasuryUSD < limits.minSafetyReserveUSD) {
      modified = true;
      totalAdjustments++;
      const isEuro = ['spain', 'germany', 'italy', 'france'].includes(club.leagueId);
      const symbol = isEuro ? '€' : '$';
      const floorVal = Math.round(limits.minSafetyReserveUSD * 1.5);
      if (floorVal >= 1000000) {
        newBudgetFormatted = `${symbol}${(floorVal / 1000000).toFixed(1)}M`;
      } else {
        newBudgetFormatted = `${symbol}${Math.round(floorVal / 1000)}k`;
      }
    }

    if (modified) {
      return {
        ...calibratedClub,
        budgetFormatted: newBudgetFormatted,
        wageBudgetFormatted: newWageFormatted
      };
    }

    return calibratedClub;
  });

  return {
    auditedClubs,
    totalAdjustments,
    auditReports
  };
}

